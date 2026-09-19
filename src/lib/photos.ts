import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import type { Guest, Photo, Settings } from './database.types'

/** Falls back to polling if the socket dies, so the projector never goes stale. */
const POLL_INTERVAL_MS = 15_000

interface Options {
  /** Hosts also see pending, hidden and deleted photos. */
  includeModerated?: boolean
  limit?: number
}

export function useLivePhotos({ includeModerated = false, limit = 500 }: Options = {}) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [loading, setLoading] = useState(true)
  const photosRef = useRef(photos)
  photosRef.current = photos

  useEffect(() => {
    let active = true

    async function load() {
      const query = supabase
        .from('photos')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      const { data } = includeModerated ? await query : await query.eq('status', 'visible')
      if (!active) return
      // A failed read must not leave the guest staring at a spinner: the empty
      // state invites them to take the first photo, and the poll retries.
      if (data) setPhotos(data)
      setLoading(false)
    }

    void load()
    const poll = window.setInterval(() => void load(), POLL_INTERVAL_MS)

    const channel = supabase
      .channel('photos-feed')
      .on<Photo>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos' },
        ({ eventType, new: row, old }) => {
          if (!active) return
          setPhotos((current) => applyChange(current, eventType, row, old, includeModerated))
        },
      )
      .subscribe()

    return () => {
      active = false
      window.clearInterval(poll)
      void supabase.removeChannel(channel)
    }
  }, [includeModerated, limit])

  return { photos, loading }
}

function applyChange(
  current: Photo[],
  eventType: string,
  row: Partial<Photo>,
  old: Partial<Photo>,
  includeModerated: boolean,
): Photo[] {
  const id = row.id ?? old.id
  if (!id) return current

  if (eventType === 'DELETE') return current.filter((p) => p.id !== id)

  const photo = row as Photo
  const visible = includeModerated || photo.status === 'visible'
  const without = current.filter((p) => p.id !== id)
  if (!visible) return without

  return [photo, ...without].sort((a, b) => b.created_at.localeCompare(a.created_at))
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

export function useGuestNames(): Map<string, string> {
  const [names, setNames] = useState(new Map<string, string>())

  useEffect(() => {
    let active = true
    void supabase
      .from('guests')
      .select('id, display_name')
      .then(({ data }) => {
        if (!active || !data) return
        setNames(new Map(data.map((g) => [g.id, g.display_name])))
      })
    return () => {
      active = false
    }
  }, [])

  return names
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
