import { supabase } from './supabase'
import { getToken } from './session'
import type { ContentStatus, Message, Photo, Settings } from './database.types'

const PURGE_BATCH = 200

export async function setContentStatus(ids: string[], status: ContentStatus): Promise<void> {
  const { error } = await supabase.from('photos').update({ status }).in('id', ids)
  if (error) throw new Error(error.message)
}

/** Removes the bytes from R2 first: a row without its object is recoverable, the reverse is not. */
export async function purgeDeleted(photos: Photo[]): Promise<void> {
  const keys = photos.flatMap((photo) =>
    [photo.web_key, photo.original_key].filter((key): key is string => Boolean(key)),
  )

  await purgeKeys(keys)

  const { error } = await supabase
    .from('photos')
    .delete()
    .in('id', photos.map((photo) => photo.id))
  if (error) throw new Error(error.message)
}

export async function setMessageStatus(ids: string[], status: ContentStatus): Promise<void> {
  const { error } = await supabase.from('messages').update({ status }).in('id', ids)
  if (error) throw new Error(error.message)
}

export async function purgeDeletedMessages(messages: Message[]): Promise<void> {
  const keys = messages
    .map((message) => message.media_key)
    .filter((key): key is string => Boolean(key))

  if (keys.length > 0) await purgeKeys(keys)

  const { error } = await supabase
    .from('messages')
    .delete()
    .in('id', messages.map((message) => message.id))
  if (error) throw new Error(error.message)
}

export async function setGuestBlocked(guestId: string, blocked: boolean): Promise<void> {
  const { error } = await supabase.from('guests').update({ blocked }).eq('id', guestId)
  if (error) throw new Error(error.message)
}

export async function trashGuestPhotos(guestId: string): Promise<void> {
  const { error } = await supabase
    .from('photos')
    .update({ status: 'deleted' })
    .eq('guest_id', guestId)
  if (error) throw new Error(error.message)
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const { error } = await supabase
    .from('settings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', true)
  if (error) throw new Error(error.message)
}

async function purgeKeys(keys: string[]): Promise<void> {
  for (let start = 0; start < keys.length; start += PURGE_BATCH) {
    const response = await fetch('/api/purge', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${getToken() ?? ''}`,
      },
      body: JSON.stringify({ keys: keys.slice(start, start + PURGE_BATCH) }),
    })
    if (!response.ok) throw new Error('purge_failed')
  }
}
