import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { USERNAME_EMAIL_DOMAIN } from '@/lib/config';
import { checkRateLimit, getClientIp, rateLimitResponse, resetRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const noStoreFetch = (url, init) => fetch(url, { ...init, cache: 'no-store' });

// Login lewat server agar percobaan salah password dibatasi per IP dan per username (anti brute-force)
export async function POST(request) {
  const ip = getClientIp(request);

  const ipRl = await checkRateLimit({ key: `login:ip:${ip}`, limit: 15, windowSec: 900 });
  if (!ipRl.allowed) {
    return rateLimitResponse(ipRl.retryAfter, 'Terlalu banyak percobaan login dari perangkat ini.');
  }

  const body = await request.json().catch(() => ({}));
  const rawUser = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!rawUser || !password || rawUser.length > 80 || password.length > 200) {
    return NextResponse.json({ error: 'Username dan password wajib diisi.' }, { status: 400 });
  }

  const userKey = `login:user:${rawUser}`;
  const userRl = await checkRateLimit({ key: userKey, limit: 5, windowSec: 900 });
  if (!userRl.allowed) {
    return rateLimitResponse(userRl.retryAfter, 'Terlalu banyak percobaan login untuk akun ini.');
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: noStoreFetch },
    }
  );

  const email = rawUser.includes('@') ? rawUser : `${rawUser}@${USERNAME_EMAIL_DOMAIN}`;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data?.session) {
    return NextResponse.json(
      { error: 'Akses ditolak. Username atau password salah.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  await resetRateLimit(userKey);

  return NextResponse.json(
    {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
