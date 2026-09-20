import { supabase } from './supabase'
import { useLiveTable } from './live'
import type { Challenge, ChallengeStatus } from './database.types'

export function useChallenges(): Challenge[] {
  const { rows } = useLiveTable<Challenge>({
    table: 'challenges',
    key: (challenge) => challenge.id,
    order: { column: 'created_at', ascending: true },
  })
  return rows
}

/** A guest proposes; only the host can publish. The database enforces both. */
export async function suggestChallenge(prompt: string, guestId: string): Promise<void> {
  const { error } = await supabase
    .from('challenges')
    .insert({ prompt: prompt.trim(), suggested_by: guestId })
  if (error) throw new Error(error.message)
}

export async function addChallenge(prompt: string, hostId: string): Promise<void> {
  const { error } = await supabase
    .from('challenges')
    .insert({ prompt: prompt.trim(), suggested_by: hostId, status: 'active' })
  if (error) throw new Error(error.message)
}

export async function setChallengeStatus(id: string, status: ChallengeStatus): Promise<void> {
  const { error } = await supabase.from('challenges').update({ status }).eq('id', id)
  if (error) throw new Error(error.message)
}
