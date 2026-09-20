import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { supabase } from './supabase'
import { getSession, getToken } from './session'
import { processFile } from './image'
import type { MediaKind } from './database.types'

interface Variant {
  blob: Blob
  contentType: string
}

interface Common {
  id: string
  attempts: number
  createdAt: number
  rowCreated: boolean
}

interface QueuedPhoto extends Common {
  target: 'photo'
  kind: MediaKind
  web: Variant
  original: Variant | null
  width: number
  height: number
  takenAt: string
  challengeId: string | null
  webKey: string | null
}

interface QueuedNote extends Common {
  target: 'message'
  kind: 'audio' | 'video'
  media: Variant
  durationMs: number | null
  mediaKey: string | null
}

type QueuedItem = QueuedPhoto | QueuedNote

interface QueueDB extends DBSchema {
  uploads: { key: string; value: QueuedItem; indexes: { 'by-created': number } }
}

export interface QueueState {
  pending: number
  stalled: boolean
}

const MAX_BACKOFF_MS = 30_000

let database: Promise<IDBPDatabase<QueueDB>> | null = null
let pumping = false
let retryTimer: number | null = null
const listeners = new Set<(state: QueueState) => void>()
let state: QueueState = { pending: 0, stalled: false }

function db() {
  database ??= openDB<QueueDB>('luliyseba-uploads', 2, {
    upgrade(instance, from, _to, tx) {
      if (from < 1) {
        const store = instance.createObjectStore('uploads', { keyPath: 'id' })
        store.createIndex('by-created', 'createdAt')
      }
      // A phone that walked out of range mid-upload is holding the guest's only
      // copy of that photo; the guestbook arrived later, so anything already
      // queued is one.
      if (from === 1) {
        void tx.objectStore('uploads').openCursor().then(async function step(cursor) {
          if (!cursor) return
          await cursor.update({ ...(cursor.value as QueuedPhoto), target: 'photo', challengeId: null })
          return step(await cursor.continue())
        })
      }
    },
  })
  return database
}

export function subscribeToQueue(listener: (state: QueueState) => void): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

async function publishState(stalled = state.stalled) {
  state = { pending: await (await db()).count('uploads'), stalled }
  for (const listener of listeners) listener(state)
}

export async function enqueuePhotos(files: File[], challengeId: string | null = null): Promise<void> {
  const instance = await db()
  for (const file of files) {
    const media = await processFile(file)
    await instance.put('uploads', {
      target: 'photo',
      id: crypto.randomUUID(),
      kind: media.kind,
      web: media.web,
      original: media.original,
      width: media.width,
      height: media.height,
      takenAt: media.takenAt,
      challengeId,
      webKey: null,
      rowCreated: false,
      attempts: 0,
      createdAt: Date.now(),
    })
  }
  await publishState()
  void pump()
}

export async function enqueueNote(
  blob: Blob,
  contentType: string,
  durationMs: number | null,
  kind: 'audio' | 'video',
): Promise<void> {
  await (await db()).put('uploads', {
    target: 'message',
    id: crypto.randomUUID(),
    kind,
    media: { blob, contentType },
    durationMs,
    mediaKey: null,
    rowCreated: false,
    attempts: 0,
    createdAt: Date.now(),
  })
  await publishState()
  void pump()
}

/**
 * Each step writes its result back to IndexedDB before the next one runs, so a
 * reload, a dead battery or a walk out of wifi range resumes instead of
 * re-uploading or duplicating the photo.
 */
export async function pump(): Promise<void> {
  if (pumping) return
  pumping = true

  try {
    const instance = await db()
    for (;;) {
      const [next] = await instance.getAllFromIndex('uploads', 'by-created', undefined, 1)
      if (!next) break
      if (!navigator.onLine) return void (await publishState(true))

      try {
        await (next.target === 'photo' ? advancePhoto(next) : advanceNote(next))
        await publishState(false)
      } catch (failure) {
        console.error('[luliyseba] subida reintentando', next.id, failure)
        next.attempts += 1
        await instance.put('uploads', next)
        await publishState(true)
        scheduleRetry(next.attempts)
        return
      }
    }
    await publishState(false)
  } finally {
    pumping = false
  }
}

async function advancePhoto(item: QueuedPhoto): Promise<void> {
  const instance = await db()

  if (!item.webKey) {
    const { key } = await putObject(item.id, 'web', item.web)
    item.webKey = key
    await instance.put('uploads', item)
  }

  if (!item.rowCreated) {
    const session = getSession()
    if (!session) throw new Error('No hay sesión')

    const { error } = await supabase.from('photos').insert({
      id: item.id,
      guest_id: session.guestId,
      web_key: item.webKey,
      original_key: null,
      width: item.width,
      height: item.height,
      bytes: item.web.blob.size,
      kind: item.kind,
      taken_at: item.takenAt,
      challenge_id: item.challengeId,
    })
    if (error) throw new Error(error.message)

    item.rowCreated = true
    await instance.put('uploads', item)
  }

  if (item.original) {
    const { key } = await putObject(item.id, 'original', item.original)
    const { error } = await supabase
      .from('photos')
      .update({ original_key: key })
      .eq('id', item.id)
    if (error) throw new Error(error.message)
  }

  await instance.delete('uploads', item.id)
}

async function advanceNote(item: QueuedNote): Promise<void> {
  const instance = await db()

  if (!item.mediaKey) {
    const { key } = await putObject(item.id, 'message', item.media)
    item.mediaKey = key
    await instance.put('uploads', item)
  }

  const session = getSession()
  if (!session) throw new Error('No hay sesión')

  const { error } = await supabase.from('messages').insert({
    id: item.id,
    guest_id: session.guestId,
    kind: item.kind,
    body: null,
    media_key: item.mediaKey,
    duration_ms: item.durationMs,
  })
  if (error) throw new Error(error.message)

  await instance.delete('uploads', item.id)
}

async function putObject(itemId: string, variant: 'web' | 'original' | 'message', file: Variant) {
  const response = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'content-type': file.contentType,
      'x-item-id': itemId,
      'x-variant': variant,
      authorization: `Bearer ${getToken() ?? ''}`,
    },
    body: file.blob,
  })
  if (!response.ok) throw new Error(`upload_failed_${response.status}`)
  return (await response.json()) as { key: string; bytes: number }
}

function scheduleRetry(attempts: number): void {
  if (retryTimer !== null) return
  const delay = Math.min(MAX_BACKOFF_MS, 2 ** attempts * 1000)
  retryTimer = window.setTimeout(() => {
    retryTimer = null
    void pump()
  }, delay)
}

export function startQueue(): void {
  window.addEventListener('online', () => void pump())
  void pump()
}
