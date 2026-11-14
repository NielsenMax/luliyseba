import { useEffect, useState } from 'react'
import { event } from '../../event.config'
import { supabase } from './supabase'
import { useLiveTable } from './live'
import type { Challenge, Photo, RoscaFinisher } from './database.types'

const RETRY_MS = 10_000
const TAKEN_REFRESH_MS = 20_000
const PLAYERS_REFRESH_MS = 30_000
const PAGE_ROWS = 1_000
const SHOWN_KEY = 'luliyseba.rosca-shown'
const SKIPS_KEY = 'luliyseba.rosca-skips'

export interface RoscaPlace {
  place: number
  finished_at: string
}

export function isWinningPlace(place: number): boolean {
  return place <= event.rosca.winningPlaces
}

/**
 * Every guest sees the same missions in their own order, or the whole salon
 * would go looking for the groom's grandmother at once. The order is a pure
 * function of the guest id, so it survives reloads and differs between phones.
 */
export function inGuestOrder(missions: Challenge[], guestId: string): Challenge[] {
  const rank = new Map(missions.map((mission) => [mission.id, scramble(`${guestId}:${mission.id}`)]))
  return [...missions].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
}

export interface MissionTurn {
  current: Challenge | null
  skip: () => void
}

/**
 * One mission at a time: the first still to do in the guest's order, or a later
 * one after skipping, coming round again once the rest are done or skipped.
 * The skip count is kept on the phone so a reload lands on the same mission.
 */
export function useMissionTurn(guestId: string, toDo: Challenge[]): MissionTurn {
  const key = `${SKIPS_KEY}.${guestId}`
  const [skips, setSkips] = useState(() => Number(localStorage.getItem(key)) || 0)

  function skip() {
    localStorage.setItem(key, String(skips + 1))
    setSkips(skips + 1)
  }

  return { current: toDo[skips % toDo.length] ?? null, skip }
}

/** FNV-1a followed by murmur3's finalizer: FNV alone barely moves the high
 *  bits when only the tail of the input changes, and the sort reads them. */
function scramble(text: string): number {
  let hash = 0x811c9dc5
  for (let at = 0; at < text.length; at += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193)
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  return (hash ^ (hash >>> 16)) >>> 0
}

/**
 * The place is handed out by Postgres when the photo that completes the set
 * lands. Asking again once this phone sees every mission done covers the
 * finish that no photo triggers, such as a mission being retired.
 */
export function useRoscaPlace(guestId: string, complete: boolean): RoscaPlace | null {
  const [place, setPlace] = useState<RoscaPlace | null>(null)

  useEffect(() => {
    if (place) return
    let active = true

    async function ask() {
      const { data } = await supabase.rpc('claim_rosca_place')
      const mine = data?.[0]
      if (active && mine) setPlace(mine)
    }

    void ask()
    const retry = complete ? window.setInterval(() => void ask(), RETRY_MS) : undefined
    return () => {
      active = false
      window.clearInterval(retry)
    }
  }, [guestId, complete, place])

  return place
}

export function useRoscaPlacesTaken(): number {
  const [taken, setTaken] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.rpc('rosca_places_taken')
      if (active && typeof data === 'number') setTaken(data)
    }

    void load()
    const poll = window.setInterval(() => void load(), TAKEN_REFRESH_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [])

  return taken
}

/** The finish screen opens by itself once per guest on this phone; after
 *  that it is a button away. */
export function claimFirstShowing(guestId: string): boolean {
  const key = `${SHOWN_KEY}.${guestId}`
  if (localStorage.getItem(key)) return false
  localStorage.setItem(key, '1')
  return true
}

export function useFinishers(): RoscaFinisher[] {
  const { rows } = useLiveTable<RoscaFinisher>({
    table: 'rosca_finishers',
    key: (finisher) => finisher.guest_id,
    order: { column: 'place', ascending: true },
  })
  return rows
}

export async function setDelivered(guestId: string, delivered: boolean): Promise<void> {
  const { error } = await supabase
    .from('rosca_finishers')
    .update({ delivered_at: delivered ? new Date().toISOString() : null })
    .eq('guest_id', guestId)
  if (error) throw new Error(error.message)
}

/** Oldest first, so each mission shows the photo that earned it. */
export async function missionPhotos(guestId: string): Promise<Photo[]> {
  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .eq('guest_id', guestId)
    .not('challenge_id', 'is', null)
    .in('status', ['visible', 'pending'])
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

/** Missions done by each guest who has started, by guest id, counted the way
 *  their own Rosca counts them: a photo waiting for approval already counts. */
export function useMissionsDone(missions: Challenge[]): Map<string, number> {
  const [done, setDone] = useState<Map<string, number>>(new Map())
  const missionIds = missions.map((mission) => mission.id).join(',')

  useEffect(() => {
    let active = true
    const counted = new Set(missionIds.split(','))

    async function load() {
      const byGuest = new Map<string, Set<string>>()
      for (const tag of await missionTags()) {
        if (!tag.challenge_id || !counted.has(tag.challenge_id)) continue
        byGuest.set(tag.guest_id, (byGuest.get(tag.guest_id) ?? new Set()).add(tag.challenge_id))
      }
      if (active) setDone(new Map([...byGuest].map(([guestId, ids]) => [guestId, ids.size])))
    }

    void load()
    const poll = window.setInterval(() => void load(), PLAYERS_REFRESH_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [missionIds])

  return done
}

type MissionTag = Pick<Photo, 'guest_id' | 'challenge_id'>

/** PostgREST hands back at most a thousand rows a request, and a full salon
 *  tags more photos than that. */
async function missionTags(): Promise<MissionTag[]> {
  const tags: MissionTag[] = []
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await supabase
      .from('photos')
      .select('guest_id, challenge_id')
      .not('challenge_id', 'is', null)
      .in('status', ['visible', 'pending'])
      .order('id')
      .range(from, from + PAGE_ROWS - 1)
    if (error) throw new Error(error.message)
    tags.push(...data)
    if (data.length < PAGE_ROWS) return tags
  }
}

/** `photosCounted` is the guest's total in the mission count. The list is read
 *  again whenever it moves, which is when one of their photos lands or goes. */
export function useMyMissionPhotos(guestId: string, photosCounted: number): Photo[] {
  const [photos, setPhotos] = useState<Photo[]>([])

  useEffect(() => {
    let active = true
    void missionPhotos(guestId).then((found) => active && setPhotos(found))
    return () => {
      active = false
    }
  }, [guestId, photosCounted])

  return photos
}
