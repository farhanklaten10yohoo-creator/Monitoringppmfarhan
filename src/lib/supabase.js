import { createClient } from '@supabase/supabase-js';
import { FORCE_LOGIN_ON_REFRESH } from './config';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: !FORCE_LOGIN_ON_REFRESH, // false = sesi hanya di memori -> refresh = login ulang
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);
