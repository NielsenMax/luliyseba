import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { useLiveTable } from './live'
import type { ContentStatus, Guest, Photo, Settings } from './database.types'

const POLL_INTERVAL_MS = 15_000

/** A screenful and a half on a phone, so the first page paints fast and the
 *  next one is already loading by the time anybody reaches the bottom. */
export const PHOTO_PAGE = 60

const NEWEST_FIRST = { column: 'created_at', ascending: false } as const

interface Options {
  /** Which shelf to read. The console asks for one at a time, because by
   *  midnight the trash is nowhere near the newest page. */
  status?: ContentStatus
  /** Filtered in the database: a moment from early in the night is thousands of
   *  photos back, well past whatever page the feed is holding. */
  moment?: string | null
  pageSize?: number
}

export function useLivePhotos({
  status = 'visible',
  moment = null,
  pageSize = PHOTO_PAGE,
}: Options = {}) {
  const { rows, loading, more, exhausted } = useLiveTable<Photo>({
    table: 'photos',
    key: (photo) => photo.id,
    match: { status, ...(moment ? { moment } : {}) },
    order: NEWEST_FIRST,
    pageSize,
  })

  return { photos: rows, loading, more, exhausted }
}

/** The ones a guest took, asked for by guest rather than sifted out of whatever
 *  page of the album happens to be loaded. */
export function useMyPhotos(guestId: string) {
  const { rows, loading, more, exhausted } = useLiveTable<Photo>({
    table: 'photos',
    key: (photo) => photo.id,
    match: { status: 'visible', guest_id: guestId },
    order: NEWEST_FIRST,
    pageSize: PHOTO_PAGE,
  })

  return { photos: rows, loading, more, exhausted }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.from('settings').select('*').single()
      if (active && data) setSettings(data)
    }

    void load()
    const poll = window.setInterval(() => void load(), POLL_INTERVAL_MS)

    const channel = supabase
      .channel('settings-feed')
      .on<Settings>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'settings' },
        ({ new: row }) => active && setSettings(row),
      )
      .subscribe()

    return () => {
      active = false
      window.clearInterval(poll)
      void supabase.removeChannel(channel)
    }
  }, [])

  return settings
}

export function useGuests(): { guests: Guest[]; reload: () => void } {
  const [guests, setGuests] = useState<Guest[]>([])
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.from('guests').select('*').order('created_at')
      if (active && data) setGuests(data)
    }

    void load()
    const poll = window.setInterval(() => void load(), POLL_INTERVAL_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [epoch])

  return { guests, reload: useCallback(() => setEpoch((n) => n + 1), []) }
}

export function useGuestNames(): Map<string, string> {
  const { guests } = useGuests()
  return useMemo(() => new Map(guests.map((guest) => [guest.id, guest.display_name])), [guests])
}

/** The only things a guest may change about their own photo. Anything else is
 *  refused by the database, not by this function. */
export async function editOwnPhoto(
  photoId: string,
  patch: { caption?: string | null; challenge_id?: string | null },
): Promise<void> {
  const { error } = await supabase.from('photos').update(patch).eq('id', photoId)
  if (error) throw new Error(error.message)
}

export async function takeOwnPhotoDown(photoId: string): Promise<void> {
  const { error } = await supabase.from('photos').update({ status: 'deleted' }).eq('id', photoId)
  if (error) throw new Error(error.message)
}

export async function renameMyself(guestId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('guests')
    .update({ display_name: name.trim() })
    .eq('id', guestId)
  if (error) throw new Error(error.message)
}
