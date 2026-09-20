import { useCallback, useEffect, useState } from 'react'
import { event } from '../../event.config'
import { supabase } from './supabase'
import { mediaUrl } from './media'
import type { Face, Photo } from './database.types'

type Engine = typeof import('@vladmandic/face-api')

export type BBox = Face['bbox']

export interface DetectedFace {
  bbox: BBox
  embedding: number[]
  score: number
}

export interface Person {
  id: string
  faceCount: number
  guestId: string | null
  cover: { bbox: BBox; webKey: string; aspect: number } | null
}

let engine: Promise<Engine> | null = null

/**
 * Seven megabytes of weights behind a dynamic import: only the machine running
 * the projector ever pays for them, and never on the guests' phones.
 */
function loadEngine(): Promise<Engine> {
  engine ??= (async () => {
    const faceapi = (await import('@vladmandic/face-api')) as Engine
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
      faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
    ])
    return faceapi
  })()
  return engine
}

/** Two scales looking at one face overlap almost exactly; two people standing
 *  shoulder to shoulder overlap far less than this. */
const SAME_FACE_OVERLAP = 0.4

function overlap(a: BBox, b: BBox): number {
  const across = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const down = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const shared = across * down
  if (shared === 0) return 0
  return shared / (a.width * a.height + b.width * b.height - shared)
}

async function facesIn(image: HTMLImageElement): Promise<DetectedFace[]> {
  const faceapi = await loadEngine()
  const kept: DetectedFace[] = []

  for (const inputSize of event.faces.inputSizes) {
    const found = await faceapi
      .detectAllFaces(
        image,
        new faceapi.TinyFaceDetectorOptions({
          inputSize,
          scoreThreshold: event.faces.minConfidence,
        }),
      )
      .withFaceLandmarks(true)
      .withFaceDescriptors()

    for (const { detection, descriptor } of found) {
      // Boxes are stored as fractions of the photo so a thumbnail can crop to a
      // face without knowing what size the photo was detected at.
      const face: DetectedFace = {
        bbox: {
          x: detection.box.x / detection.imageWidth,
          y: detection.box.y / detection.imageHeight,
          width: detection.box.width / detection.imageWidth,
          height: detection.box.height / detection.imageHeight,
        },
        embedding: [...descriptor],
        score: detection.score,
      }

      const twin = kept.find((seen) => overlap(seen.bbox, face.bbox) > SAME_FACE_OVERLAP)
      if (!twin) kept.push(face)
      else if (face.score > twin.score) kept[kept.indexOf(twin)] = face
    }
  }

  return kept
}

/**
 * The query string is what makes this work. The projector has already shown
 * most of these photos through a plain <img>, and a browser will hand that
 * cached copy back to a crossOrigin request and then refuse it for having no
 * CORS approval — so the sweeper asks for a cache entry of its own. R2 egress
 * is free and only this one machine pays the second request.
 */
function loadForReading(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`no_image:${url}`))
    image.src = `${url}?faces=1`
  })
}

const IDLE_DELAY_MS = 20_000
const BUSY_DELAY_MS = 1_500
/** Reads that keep failing are a broken object, not a busy night. */
const GIVE_UP_AFTER = 3

export interface SweepState {
  pending: number
  working: boolean
}

/**
 * Runs where the projector runs: the one machine at the party that is plugged
 * in, idle between slides, and already trusted with the host code. A photo it
 * fails to read comes back on the next pass until GIVE_UP_AFTER tries, so a
 * dropped connection costs a retry and a broken object never parks the queue.
 */
export function useFaceSweeper(enabled: boolean): SweepState {
  const [state, setState] = useState<SweepState>({ pending: 0, working: false })

  useEffect(() => {
    if (!enabled) return
    let active = true
    let timer = 0

    async function tick() {
      if (!active) return

      const { count } = await supabase
        .from('photos')
        .select('id', { count: 'exact', head: true })
        .eq('faces_processed', false)
        .eq('kind', 'photo')
        .eq('status', 'visible')
        .lt('faces_attempts', GIVE_UP_AFTER)

      const { data } = await supabase
        .from('photos')
        .select('id, web_key')
        .eq('faces_processed', false)
        .eq('kind', 'photo')
        .eq('status', 'visible')
        .lt('faces_attempts', GIVE_UP_AFTER)
        .order('created_at')
        .limit(event.faces.batchSize)

      const batch = data ?? []
      if (active) setState({ pending: count ?? 0, working: batch.length > 0 })

      for (const photo of batch) {
        if (!active) return
        try {
          const found = await facesIn(await loadForReading(mediaUrl(photo.web_key)))
          await supabase.rpc('record_faces', { p_photo_id: photo.id, p_faces: found })
        } catch (failure) {
          // Recording an empty result here would file the photo as processed,
          // which is what a photo of the cake looks like, and it would never be
          // read again. A counted failure comes back on the next sweep.
          console.error('[luliyseba] no pudimos leer esta foto', photo.id, failure)
          await supabase.rpc('note_face_failure', { p_photo_id: photo.id })
        }
      }

      if (active) timer = window.setTimeout(tick, batch.length ? BUSY_DELAY_MS : IDLE_DELAY_MS)
    }

    void tick()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [enabled])

  return state
}

export function usePeople(): { people: Person[]; reload: () => void } {
  const [people, setPeople] = useState<Person[]>([])
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    let active = true

    void (async () => {
      const { data: clusters } = await supabase
        .from('face_clusters')
        .select('id, face_count, cover_face_id, guest_id')
        .order('face_count', { ascending: false })

      if (!active || !clusters) return

      const covers = clusters
        .map((cluster) => cluster.cover_face_id)
        .filter((id): id is string => Boolean(id))

      // The cover photo comes back with the face: a group's only photo may sit
      // far outside the newest few hundred the feed is holding.
      const { data: faces } = covers.length
        ? await supabase
            .from('faces')
            .select('id, bbox, photos(web_key, width, height)')
            .in('id', covers)
        : { data: [] }

      if (!active) return
      const byId = new Map(((faces ?? []) as CoverRow[]).map((face) => [face.id, face]))

      setPeople(
        clusters.map((cluster) => {
          const cover = cluster.cover_face_id ? byId.get(cluster.cover_face_id) : undefined
          return {
            id: cluster.id,
            faceCount: cluster.face_count,
            guestId: cluster.guest_id,
            cover: cover?.photos
              ? {
                  bbox: cover.bbox,
                  webKey: cover.photos.web_key,
                  aspect: cover.photos.width / cover.photos.height,
                }
              : null,
          }
        }),
      )
    })()

    return () => {
      active = false
    }
  }, [epoch])

  return { people, reload: useCallback(() => setEpoch((n) => n + 1), []) }
}

interface CoverRow {
  id: string
  bbox: BBox
  photos: Pick<Photo, 'web_key' | 'width' | 'height'> | null
}

/** The photos a guest appears in, as opposed to the ones they took. Resolved
 *  in one query on the server: somebody who danced all night appears in more
 *  photos than fit in a URL. */
export function usePhotosOfMe(guestId: string | null, epoch: number): Photo[] {
  const [photos, setPhotos] = useState<Photo[]>([])

  useEffect(() => {
    if (!guestId) return
    let active = true

    void supabase
      .rpc('photos_with_guest', { p_guest_id: guestId })
      .then(({ data }) => {
        if (active && data) setPhotos(data)
      })

    return () => {
      active = false
    }
  }, [guestId, epoch])

  return photos
}

export async function claimPerson(clusterId: string, claim: boolean): Promise<void> {
  const { error } = await supabase.rpc('claim_cluster', {
    p_cluster_id: clusterId,
    p_claim: claim,
  })
  if (error) throw new Error(error.message)
}

export async function setFacesOptOut(on: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_faces_opt_out', { p_on: on })
  if (error) throw new Error(error.message)
}

export async function forgetAllFaces(): Promise<void> {
  const { error } = await supabase.rpc('forget_all_faces', {})
  if (error) throw new Error(error.message)
}
