import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { AlbumStats } from './database.types'

const REFRESH_MS = 20_000

/** Counted in Postgres. The console used to add up the page of photos it had
 *  loaded, so every number froze once the album passed one page. */
export function useAlbumStats(): AlbumStats | null {
  const [stats, setStats] = useState<AlbumStats | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.rpc('album_stats')
      if (active && data) setStats(data)
    }

    void load()
    const poll = window.setInterval(() => void load(), REFRESH_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [])

  return stats
}

export function useGuestPhotoCounts(): Map<string, number> {
  const [counts, setCounts] = useState(new Map<string, number>())

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.rpc('guest_photo_counts')
      if (active && data) setCounts(new Map(data.map((row) => [row.guest_id, row.photos])))
    }

    void load()
    const poll = window.setInterval(() => void load(), REFRESH_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [])

  return counts
}

export interface ChallengeProgress {
  photos: number
  mine: number
}

/** `reload` exists for the photo that just finished uploading: the guest is
 *  watching for that mission to tick, and the poll could be twenty seconds off. */
export function useChallengeProgress() {
  const [progress, setProgress] = useState(new Map<string, ChallengeProgress>())
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.rpc('challenge_progress')
      if (active && data) {
        setProgress(
          new Map(data.map((row) => [row.challenge_id, { photos: row.photos, mine: row.mine }])),
        )
      }
    }

    void load()
    const poll = window.setInterval(() => void load(), REFRESH_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [epoch])

  return { progress, reload: useCallback(() => setEpoch((n) => n + 1), []) }
}
