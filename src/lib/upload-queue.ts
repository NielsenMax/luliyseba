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
  failed?: boolean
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
  failed: number
  broken: boolean
  /** Missions whose photo is on this phone and still trying to go up. */
  challengesWaiting: string[]
}

const MAX_BACKOFF_MS = 30_000
/** Tries before a photo is set aside so the rest of the night can go up. */
const GIVE_UP_AFTER = 3
/** A wedged IndexedDB answers neither success nor error, and a photo waiting
 *  on it forever looks exactly like a photo the app threw away. */
const DB_OPEN_TIMEOUT_MS = 5_000

let database: Promise<IDBPDatabase<QueueDB>> | null = null
let pumping = false
let retryTimer: number | null = null
const listeners = new Set<(state: QueueState) => void>()
export const EMPTY_QUEUE: QueueState = {
  pending: 0,
  stalled: false,
  failed: 0,
  broken: false,
  challengesWaiting: [],
}

let state = EMPTY_QUEUE

function db() {
  database ??= openOrGiveUp()
  return database
}

async function openOrGiveUp(): Promise<IDBPDatabase<QueueDB>> {
  try {
    return await Promise.race([openQueueDb(), refuseAfter(DB_OPEN_TIMEOUT_MS)])
  } catch (failure) {
    database = null
    throw failure
  }
}

function refuseAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('cola_sin_respuesta')), ms))
}

function openQueueDb() {
  return openDB<QueueDB>('luliyseba-uploads', 2, {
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
}

export function subscribeToQueue(listener: (state: QueueState) => void): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

function announce(next: QueueState) {
  state = next
  for (const listener of listeners) listener(state)
}

async function publishState(stalled = state.stalled) {
  try {
    const waiting = await (await db()).getAll('uploads')
    const failed = waiting.filter((item) => item.failed).length
    const challengesWaiting = waiting.flatMap((item) =>
      item.target === 'photo' && item.challengeId && !item.failed ? [item.challengeId] : [],
    )
    announce({ pending: waiting.length - failed, stalled, failed, broken: false, challengesWaiting })
  } catch {
    announce({ ...state, stalled: false, broken: true })
  }
}

export async function enqueuePhotos(
  files: File[],
  challengeId: string | null = null,
): Promise<number> {
  let instance
  try {
    instance = await db()
  } catch {
    announce({ ...state, stalled: false, broken: true })
    return 0
  }

  let rejected = 0

  for (const file of files) {
    let media
    try {
      media = await processFile(file)
    } catch (failure) {
      // One file the phone cannot decode used to reject the whole call and
      // take the rest of the selection down with it, without a word.
      console.error('[luliyseba] no pudimos preparar este archivo', file.name, failure)
      rejected += 1
      continue
    }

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
  return rejected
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
    let instance
    try {
      instance = await db()
    } catch {
      return announce({ ...state, stalled: false, broken: true })
    }

    for (;;) {
      const next = await oldestWaiting(instance)
      if (!next) break
      if (!navigator.onLine) return void (await publishState(true))

      try {
        await (next.target === 'photo' ? advancePhoto(next) : advanceNote(next))
        await publishState(false)
      } catch (failure) {
        console.error('[luliyseba] subida reintentando', next.id, failure)
        next.attempts += 1
        next.failed = next.attempts >= GIVE_UP_AFTER
        await instance.put('uploads', next)
        await publishState(!next.failed)
        if (next.failed) continue
        scheduleRetry(next.attempts)
        return
      }
    }
    await publishState(false)
  } finally {
    pumping = false
  }
}

/** Walks past the ones already given up on, which stay for the next launch. */
async function oldestWaiting(instance: IDBPDatabase<QueueDB>): Promise<QueuedItem | undefined> {
  let cursor = await instance.transaction('uploads').store.index('by-created').openCursor()
  while (cursor) {
    if (!cursor.value.failed) return cursor.value
    cursor = await cursor.continue()
  }
  return undefined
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

/** Without this the browser may clear IndexedDB when the phone runs short of
 *  space, and a photo waiting there may be the only copy. Browsers grant it by
 *  their own rules; a refusal changes nothing. */
async function keepQueueThroughStoragePressure(): Promise<void> {
  const persisted = await navigator.storage?.persist?.()
  if (persisted === false) console.info('[luliyseba] el navegador no garantizó el almacenamiento de la cola')
}

/**
 * Opening the app is the guest's own retry: the venue wifi that refused a photo
 * an hour ago is not the wifi it is on now, so everything set aside goes back
 * in the queue.
 */
export function startQueue(): void {
  window.addEventListener('online', () => void pump())
  void keepQueueThroughStoragePressure()

  void (async () => {
    try {
      const instance = await db()
      for (const item of await instance.getAll('uploads')) {
        if (item.failed) await instance.put('uploads', { ...item, failed: false, attempts: 0 })
      }
    } catch {
      return announce({ ...state, stalled: false, broken: true })
    }
    await publishState(false)
    void pump()
  })()
}
