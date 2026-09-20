import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { newestFirst, useLiveTable } from './live'
import type { Guest, Photo, Settings } from './database.types'

const POLL_INTERVAL_MS = 15_000

interface Options {
  /** Hosts also see pending, hidden and deleted photos. */
  includeModerated?: boolean
  limit?: number
}

export function useLivePhotos({ includeModerated = false, limit = 500 }: Options = {}) {
  const { rows, loading } = useLiveTable<Photo>({
    table: 'photos',
    key: (photo) => photo.id,
    filter: includeModerated ? undefined : { column: 'status', value: 'visible' },
    order: newestFirst,
    limit,
  })

  return { photos: rows, loading }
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

export function useGuests(): Guest[] {
  const [guests, setGuests] = useState<Guest[]>([])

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
  }, [])

  return guests
}

export function useGuestNames(): Map<string, string> {
  const guests = useGuests()
  return useMemo(
    () => new Map(guests.map((guest) => [guest.id, guest.display_name])),
    [guests],
  )
}

/** The only two things a guest may change about their own photo. Anything else
 *  is refused by the database, not by this function. */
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
