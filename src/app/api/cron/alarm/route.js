import { NextResponse } from 'next/server';
import { runAlarmDigest } from '@/lib/alarmNotify';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

// Dipanggil otomatis oleh Vercel Cron (lihat vercel.json). Vercel menyertakan
// "Authorization: Bearer <CRON_SECRET>" jika variabel CRON_SECRET diisi.
export async function GET(request) {
  const ip = getClientIp(request);
  const secret = process.env.CRON_SECRET;

  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    const badRl = await checkRateLimit({ key: `cron:bad:${ip}`, limit: 10, windowSec: 900 });
    if (!badRl.allowed) return rateLimitResponse(badRl.retryAfter, 'Akses ditolak terlalu sering.');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const okRl = await checkRateLimit({ key: 'cron:ok', limit: 5, windowSec: 3600 });
  if (!okRl.allowed) return rateLimitResponse(okRl.retryAfter, 'Cron alarm sudah dijalankan terlalu sering.');

  try {
    return NextResponse.json(await runAlarmDigest({ force: false }));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
