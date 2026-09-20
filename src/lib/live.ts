import { useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'

// The caller declares the row type; this hook only needs a builder it can aim
// at any table, which the generated union of table names cannot express.
const anyTable = supabase as unknown as SupabaseClient

/** Falls back to polling if the socket dies, so the projector never goes stale. */
const POLL_INTERVAL_MS = 15_000

export interface LiveOptions<Row> {
  table: string
  /** Identity of a row, so an update replaces it instead of duplicating it. */
  key: (row: Row) => string
  columns?: string
  /** Narrows the first read server-side and every live row client-side. */
  filter?: { column: keyof Row & string; value: string }
  order?: (a: Row, b: Row) => number
  limit?: number
}

/**
 * One subscription and one poll per table. Everything the party watches — the
 * feed, the guestbook, the consignas, the hearts — arrives the same way, so a
 * dropped socket recovers identically everywhere.
 */
export function useLiveTable<Row>(options: LiveOptions<Row>) {
  const { table, columns = '*', filter, limit } = options
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)

  // Re-reading these through a ref keeps a caller's inline arrow from tearing
  // down the subscription on every render.
  const shape = useRef(options)
  shape.current = options

  useEffect(() => {
    let active = true

    async function load() {
      let query = anyTable.from(table).select(columns)
      if (filter) query = query.eq(filter.column as string, filter.value)
      if (limit) query = query.limit(limit)

      const { data } = await query
      if (!active) return
      // A failed read must not leave a guest staring at a spinner: the empty
      // state still invites them to act, and the poll retries.
      if (data) setRows(sorted(data as Row[], shape.current.order))
      setLoading(false)
    }

    void load()
    const poll = window.setInterval(() => void load(), POLL_INTERVAL_MS)

    const channel = supabase
      .channel(`live-${table}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        ({ eventType, new: fresh, old }) => {
          if (!active) return
          setRows((current) => apply(current, eventType, fresh as Row, old as Row, shape.current))
        },
      )
      .subscribe()

    return () => {
      active = false
      window.clearInterval(poll)
      void supabase.removeChannel(channel)
    }
  }, [table, columns, filter?.column, filter?.value, limit])

  return { rows, loading }
}

function sorted<Row>(rows: Row[], order?: (a: Row, b: Row) => number): Row[] {
  return order ? [...rows].sort(order) : rows
}

function apply<Row>(
  current: Row[],
  eventType: string,
  fresh: Row,
  old: Row,
  { key, filter, order }: LiveOptions<Row>,
): Row[] {
  const identity = key(eventType === 'DELETE' ? old : fresh)
  const without = current.filter((row) => key(row) !== identity)

  if (eventType === 'DELETE') return without
  if (filter && String(fresh[filter.column]) !== filter.value) return without

  return sorted([fresh, ...without], order)
}

export const newestFirst = <Row extends { created_at: string }>(a: Row, b: Row) =>
  b.created_at.localeCompare(a.created_at)

export const oldestFirst = <Row extends { created_at: string }>(a: Row, b: Row) =>
  a.created_at.localeCompare(b.created_at)
