import 'server-only'

import { createClient } from '@supabase/supabase-js'

export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY
  if (!secretKey) {
    throw new Error(
      'Set SUPABASE_SECRET_KEY in .env.local before using the admin client.',
    )
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    'https://xjhtxxnsignhukcpgsfk.supabase.co'

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })
}
