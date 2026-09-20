import { useMemo } from 'react'
import { supabase } from './supabase'
import { useLiveTable } from './live'
import type { Like } from './database.types'

export interface Hearts {
  counts: Map<string, number>
  mine: Set<string>
  total: number
}

/**
 * Counted from the rows rather than a column on `photos`: a denormalised
 * counter would have to be written by a trigger that guests are not allowed to
 * fire, and the whole night's hearts fit in one small table anyway.
 */
export function useHearts(guestId: string | null): Hearts {
  const { rows } = useLiveTable<Like>({
    table: 'likes',
    key: (like) => `${like.photo_id}:${like.guest_id}`,
  })

  return useMemo(() => {
    const counts = new Map<string, number>()
    const mine = new Set<string>()

    for (const like of rows) {
      counts.set(like.photo_id, (counts.get(like.photo_id) ?? 0) + 1)
      if (like.guest_id === guestId) mine.add(like.photo_id)
    }

    return { counts, mine, total: rows.length }
  }, [rows, guestId])
}

export async function setHeart(photoId: string, guestId: string, on: boolean): Promise<void> {
  const { error } = on
    ? await supabase.from('likes').insert({ photo_id: photoId, guest_id: guestId })
    : await supabase.from('likes').delete().eq('photo_id', photoId).eq('guest_id', guestId)

  // Tapping twice fast lands the same row twice; that is the guest getting what
  // they asked for, not a failure to report.
  if (error && error.code !== '23505') throw new Error(error.message)
}
