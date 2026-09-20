import { supabase } from './supabase'
import type { Session } from './session'

/**
 * A token is minted before the row that backs it exists, and the insert that
 * follows can fail on bad wifi. That leaves a guest able to open the app and
 * nothing else, because every photo, heart and signature points at a guest row
 * that is not there. Re-asserting it on every start costs one request and
 * heals that silently.
 *
 * It never overwrites: a guest who changed their name in the app keeps it.
 */
export async function ensureGuestRow(session: Session): Promise<void> {
  await supabase
    .from('guests')
    .upsert({ id: session.guestId, display_name: session.name }, { ignoreDuplicates: true })
}
