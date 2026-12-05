import { NextResponse } from 'next/server';
import { runAlarmDigest } from '@/lib/alarmNotify';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

// Dipanggil otomatis oleh Vercel Cron (lihat vercel.json). Vercel menyertakan
// "Authorization: Bearer <CRON_SECRET>" jika variabel CRON_SECRET diisi.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    return NextResponse.json(await runAlarmDigest({ force: false }));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
