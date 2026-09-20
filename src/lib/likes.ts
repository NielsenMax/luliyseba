import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/**
 * Only the guest's own hearts, which is a short list. The counts live on the
 * photo rows, where they arrive with the feed instead of as a second table
 * every phone would have to hold in full.
 */
export function useMyHearts(guestId: string | null) {
  const [mine, setMine] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!guestId) return
    let active = true

    void supabase
      .from('likes')
      .select('photo_id')
      .eq('guest_id', guestId)
      .then(({ data }) => {
        if (active && data) setMine(new Set(data.map((like) => like.photo_id)))
      })

    return () => {
      active = false
    }
  }, [guestId])

  const set = useCallback(
    async (photoId: string, on: boolean) => {
      if (!guestId) return
      setMine((current) => {
        const next = new Set(current)
        if (on) next.add(photoId)
        else next.delete(photoId)
        return next
      })

      const { error } = on
        ? await supabase.from('likes').insert({ photo_id: photoId, guest_id: guestId })
        : await supabase.from('likes').delete().eq('photo_id', photoId).eq('guest_id', guestId)

      // Tapping twice fast lands the same row twice; that is the guest getting
      // what they asked for, not a failure to report.
      if (error && error.code !== '23505') throw new Error(error.message)
    },
    [guestId],
  )

  return { mine, set }
}

export type Hearts = ReturnType<typeof useMyHearts>
