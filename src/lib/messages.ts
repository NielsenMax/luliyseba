import { supabase } from './supabase'
import { useLiveTable } from './live'
import type { ContentStatus, Message } from './database.types'

export function useMessages({ status = 'visible' }: { status?: ContentStatus } = {}) {
  const { rows, loading } = useLiveTable<Message>({
    table: 'messages',
    key: (message) => message.id,
    match: { status },
    order: { column: 'created_at', ascending: false },
  })

  return { messages: rows, loading }
}

export async function signGuestbook(guestId: string, body: string): Promise<void> {
  const { error } = await supabase.from('messages').insert({
    id: crypto.randomUUID(),
    guest_id: guestId,
    kind: 'text',
    body: body.trim(),
    media_key: null,
    duration_ms: null,
  })
  if (error) throw new Error(error.message)
}

export async function takeOwnMessageDown(id: string): Promise<void> {
  const { error } = await supabase.from('messages').update({ status: 'deleted' }).eq('id', id)
  if (error) throw new Error(error.message)
}
