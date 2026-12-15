import { createClient } from '@supabase/supabase-js';
import { FORCE_LOGIN_ON_REFRESH } from './config';

// Bila dibuka lewat IP jaringan lokal LAN (mis. http://192.168.x.x:3000), arahkan trafik Supabase
// melewati proxy lokal (/sb-proxy) sehingga perangkat LAN tanpa akses internet tetap bisa terhubung.
const isLanHost = (h) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(h);

const supabaseUrl =
  typeof window !== 'undefined' && isLanHost(window.location.hostname)
    ? `${window.location.origin}/sb-proxy`
    : process.env.NEXT_PUBLIC_SUPABASE_URL;

export const supabase = createClient(
  supabaseUrl,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: !FORCE_LOGIN_ON_REFRESH, // false = sesi hanya di memori -> refresh = login ulang
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);
