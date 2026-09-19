import { createClient } from '@supabase/supabase-js'
import { getToken } from './session'
import type { Database } from './database.types'

export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    accessToken: async () => getToken() ?? '',
    realtime: { params: { eventsPerSecond: 20 } },
  },
)
