import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { runAlarmDigest, sendTest } from '@/lib/alarmNotify';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

// Dipanggil dari tombol di aplikasi. Hanya user yang sedang login (token Supabase valid) yang boleh.
export async function POST(request) {
  const ip = getClientIp(request);
  const ipRl = await checkRateLimit({ key: `notify:ip:${ip}`, limit: 20, windowSec: 600 });
  if (!ipRl.allowed) {
    return rateLimitResponse(ipRl.retryAfter, 'Terlalu banyak permintaan kirim notifikasi.');
  }

  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const channel = body.channel === 'whatsapp' ? 'whatsapp' : 'telegram';
  const label = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';

  // Batasi pengiriman per user & kanal (maks 5x per 10 menit) agar kuota Fonnte/Telegram aman dari spam
  const userRl = await checkRateLimit({ key: `notify:user:${data.user.id}:${channel}`, limit: 5, windowSec: 600 });
  if (!userRl.allowed) {
    return rateLimitResponse(userRl.retryAfter, `Batas kirim ke ${label} tercapai (maks 5x per 10 menit).`);
  }

  try {
    if (body.test) {
      await sendTest(channel);
      return NextResponse.json({ sent: 0, message: `Pesan tes terkirim ke ${label}.` });
    }
    return NextResponse.json(await runAlarmDigest({ force: true, channel, userToken: token }));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
