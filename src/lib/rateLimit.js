// KHUSUS SERVER (dipakai oleh route API). Jangan di-import dari komponen client.
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const noStoreFetch = (url, init) => fetch(url, { ...init, cache: 'no-store' });

// Fallback in-memory bila SUPABASE_SERVICE_ROLE_KEY belum ada di lokal atau rate_limit.sql belum dijalankan
const memStore = new Map();

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: noStoreFetch },
  });
}

/** Ambil IP client secara aman dari header proxy / Vercel */
export function getClientIp(request) {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0].trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip') || request.headers.get('cf-connecting-ip');
  return (realIp ? realIp.trim() : 'unknown').slice(0, 64);
}

function checkMemory(key, limit, windowSec) {
  const now = Date.now();
  if (memStore.size > 2000) {
    for (const [k, v] of memStore) if (v.end <= now) memStore.delete(k);
  }
  const cur = memStore.get(key);
  let hits = 1;
  let end = now + windowSec * 1000;
  if (cur && cur.end > now) {
    hits = cur.hits + 1;
    end = cur.end;
  }
  memStore.set(key, { hits, end });
  return {
    allowed: hits <= limit,
    remaining: Math.max(0, limit - hits),
    retryAfter: Math.max(1, Math.ceil((end - now) / 1000)),
    hits,
    source: 'memory',
  };
}

/**
 * Cek dan naikkan hitungan rate limit.
 * Utama: RPC atomik public.check_rate_limit di Supabase (persisten lintas instance Vercel).
 * Fallback otomatis ke in-memory bila env service_role / fungsi SQL belum tersedia.
 */
export async function checkRateLimit({ key, limit, windowSec }) {
  const db = serviceClient();
  if (!db) return checkMemory(key, limit, windowSec);
  try {
    const { data, error } = await db.rpc('check_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_sec: windowSec,
    });
    if (error) return checkMemory(key, limit, windowSec);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return checkMemory(key, limit, windowSec);
    return {
      allowed: !!row.allowed,
      remaining: Number(row.remaining ?? 0),
      retryAfter: Math.max(1, Number(row.retry_after ?? windowSec)),
      hits: Number(row.hits ?? 1),
      source: 'supabase',
    };
  } catch {
    return checkMemory(key, limit, windowSec);
  }
}

/** Reset hitungan rate limit (misalnya saat login berhasil) */
export async function resetRateLimit(key) {
  memStore.delete(key);
  const db = serviceClient();
  if (!db) return;
  try {
    await db.rpc('reset_rate_limit', { p_key: key });
  } catch {
    // abaikan jika SQL belum dijalankan
  }
}

export function fmtWait(sec) {
  const s = Math.max(1, Math.ceil(Number(sec) || 1));
  if (s < 60) return `${s} detik`;
  const m = Math.ceil(s / 60);
  return `${m} menit`;
}

/** Respon HTTP 429 standar dengan header Retry-After */
export function rateLimitResponse(retryAfter, prefix = 'Terlalu banyak permintaan.') {
  const wait = Math.max(1, Math.ceil(Number(retryAfter) || 60));
  return NextResponse.json(
    { error: `${prefix} Coba lagi dalam ${fmtWait(wait)}.`, retryAfter: wait },
    {
      status: 429,
      headers: {
        'Retry-After': String(wait),
        'Cache-Control': 'no-store',
      },
    }
  );
}
