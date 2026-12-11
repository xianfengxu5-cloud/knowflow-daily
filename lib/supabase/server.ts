import 'server-only'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'

const PUBLIC_SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  'https://xjhtxxnsignhukcpgsfk.supabase.co'

const PUBLIC_SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  'sb_publishable_IB0nj_5t51C5gPBUnDyfVg_jQZLylX2'

export async function createClient() {
  return createSupabaseClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })
}
