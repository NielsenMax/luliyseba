import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'

// The caller declares the row type; this hook only needs a builder it can aim
// at any table, which the generated union of table names cannot express.
const anyTable = supabase as unknown as SupabaseClient

/** Falls back to polling if the socket dies, so the projector never goes stale. */
const POLL_INTERVAL_MS = 15_000

export interface Order<Row> {
  column: keyof Row & string
  ascending?: boolean
}

export interface LiveOptions<Row> {
  table: string
  /** Identity of a row, so an update replaces it instead of duplicating it. */
  key: (row: Row) => string
  columns?: string
  /** Equality constraints, applied to the first read server-side and to every
   *  live row after it. */
  match?: Partial<Record<keyof Row & string, string>>
  /** Sorted in the database, not after the fact: a page has to hold the newest
   *  rows rather than whichever ones came back. */
  order?: Order<Row>
  /** Rows per page. Omit to read the whole table. */
  pageSize?: number
}

/**
 * One subscription and one paged read per table. Everything the party watches —
 * the feed, the guestbook, the consignas — arrives the same way, so a dropped
 * socket recovers identically everywhere.
 */
export function useLiveTable<Row>(options: LiveOptions<Row>) {
  const { table, columns = '*', match, order, pageSize } = options
  const constraints = JSON.stringify(match ?? {})
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [reach, setReach] = useState(pageSize ?? 0)
  const [exhausted, setExhausted] = useState(!pageSize)

  // Two hooks can watch the same table — the feed and the guest's own photos
  // both watch `photos` — and the client refuses a second listener on a channel
  // it has already subscribed, so each instance gets its own name.
  const mine = useId()

  // Re-reading these through a ref keeps a caller's inline arrow from tearing
  // down the subscription on every render.
  const shape = useRef(options)
  shape.current = options

  useEffect(() => {
    let active = true

    async function load() {
      let query = anyTable.from(table).select(columns)
      for (const [column, value] of Object.entries(match ?? {})) query = query.eq(column, value)
      if (order) query = query.order(order.column, { ascending: order.ascending ?? false })
      if (reach) query = query.limit(reach)

      const { data } = await query
      if (!active) return
      // A failed read must not leave a guest staring at a spinner: the empty
      // state still invites them to act, and the poll retries.
      if (data) {
        setRows(data as Row[])
        if (reach) setExhausted(data.length < reach)
      }
      setLoading(false)
    }

    void load()
    const poll = window.setInterval(() => void load(), POLL_INTERVAL_MS)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [table, columns, constraints, order?.column, order?.ascending, reach])

  useEffect(() => {
    let active = true
    const channel = supabase
      .channel(`live-${table}-${mine}`)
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
      void supabase.removeChannel(channel)
    }
  }, [table, mine])

  const more = useCallback(() => {
    if (pageSize) setReach((sofar) => sofar + pageSize)
  }, [pageSize])

  return { rows, loading, more, exhausted }
}

function apply<Row>(
  current: Row[],
  eventType: string,
  fresh: Row,
  old: Row,
  { key, match, order }: LiveOptions<Row>,
): Row[] {
  const identity = key(eventType === 'DELETE' ? old : fresh)
  const without = current.filter((row) => key(row) !== identity)

  if (eventType === 'DELETE') return without

  for (const [column, value] of Object.entries(match ?? {})) {
    if (String(fresh[column as keyof Row]) !== value) return without
  }

  const next = [fresh, ...without]
  return order ? next.sort(comparing(order)) : next
}

function comparing<Row>({ column, ascending = false }: Order<Row>) {
  return (a: Row, b: Row) => {
    const [left, right] = [a[column], b[column]]
    const side = left < right ? -1 : left > right ? 1 : 0
    return ascending ? side : -side
  }
}
