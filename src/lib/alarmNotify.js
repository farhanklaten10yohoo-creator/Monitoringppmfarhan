// KHUSUS SERVER (dipakai oleh route API). Jangan di-import dari komponen client:
// file ini memakai SUPABASE_SERVICE_ROLE_KEY, token bot Telegram, dan token Fonnte yang tidak boleh sampai ke browser.
import { createClient } from '@supabase/supabase-js';
import { diffDays, deadlineBasis, addDaysISO, fmtLong } from './utils';

const SPO_COLS = 'no_spo,nama_order,deadline,deadline_revisi';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MAX_LEN = 3500; // batas Telegram 4096 karakter per pesan, sisakan ruang

// tanggal hari ini menurut WIB (server Vercel berjalan di UTC)
export const jakartaToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// Paksa Next.js 14 tidak meng-cache request GET dari @supabase/supabase-js di Vercel Data Cache
const noStoreFetch = (url, init) => fetch(url, { ...init, cache: 'no-store' });

function admin(userToken) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    return createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: noStoreFetch },
    });
  }
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey && userToken) {
    return createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: noStoreFetch, headers: { Authorization: `Bearer ${userToken}` } },
    });
  }
  throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diatur di .env.local / Vercel.');
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const splitEnv = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

const hasTelegram = () => !!(process.env.TELEGRAM_BOT_TOKEN && splitEnv(process.env.TELEGRAM_CHAT_ID).length);
const hasWhatsApp = () => !!(process.env.FONNTE_TOKEN && splitEnv(process.env.FONNTE_TARGET).length);

/** Kirim teks ke semua chat id Telegram (pisahkan koma di TELEGRAM_CHAT_ID: boleh pribadi dan grup) */
export async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = splitEnv(process.env.TELEGRAM_CHAT_ID);
  if (!token || !chatIds.length) throw new Error('TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diatur di env.');
  for (const chat_id of chatIds) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const j = await res.json().catch(() => ({}));
    if (!j.ok) throw new Error(`Telegram menolak pesan (${j.description || res.status}).`);
  }
}

/** Kirim teks ke semua target WhatsApp lewat Fonnte (pisahkan koma di FONNTE_TARGET: nomor WA atau ID grup ...@g.us) */
export async function sendWhatsApp(text) {
  const token = process.env.FONNTE_TOKEN;
  const targets = splitEnv(process.env.FONNTE_TARGET);
  if (!token || !targets.length) throw new Error('FONNTE_TOKEN atau FONNTE_TARGET belum diatur di env.');
  for (const target of targets) {
    const body = new FormData();
    body.append('target', target);
    body.append('message', text);
    body.append('countryCode', '62');
    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: { Authorization: token },
      body,
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.status) throw new Error(`Fonnte menolak pesan (${j.reason || j.message || res.status}).`);
  }
}

export async function sendTest(channel = 'telegram') {
  if (channel === 'whatsapp') {
    return sendWhatsApp('*Tes koneksi Alarm SPO berhasil.*\nPeringatan SPO urgent akan dikirim ke WhatsApp ini.');
  }
  return sendTelegram('<b>Tes koneksi Alarm SPO berhasil.</b>\nPeringatan SPO urgent akan dikirim ke chat ini.');
}

function tanggalPanjang(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${fmtLong(iso)}`;
}

function itemText({ a, info, basis, start, diff }, mode = 'html') {
  const icon = diff !== null ? (diff <= 0 ? '🔴' : diff <= 3 ? '🟠' : '🟡') : '🟠';
  const bold = (s) => (mode === 'wa' ? `*${s}*` : `<b>${esc(s)}</b>`);
  const plain = (s) => (mode === 'wa' ? String(s ?? '') : esc(s));
  const tag = a.remind_from ? `Aktif ${fmtLong(a.remind_from)}` : `H-${a.h_minus ?? 0}`;
  const lines = [`${icon} ${bold(a.no_spo)} (${tag})`];
  if (info?.nama_order) lines.push(plain(info.nama_order));
  if (basis && diff !== null) {
    const sisa = diff < 0 ? `Terlewat ${-diff} hari` : diff === 0 ? 'Deadline HARI INI' : `${diff} hari lagi`;
    lines.push(`Deadline ${fmtLong(basis)} · ${bold(sisa)}`);
  } else if (start) {
    lines.push(`Pengingat aktif sejak ${fmtLong(start)}`);
  }
  if (a.catatan) lines.push(`Catatan: ${plain(a.catatan)}`);
  return lines.join('\n');
}

/** Susun pesan; dipecah jika terlalu panjang. mode: 'html' (Telegram) | 'wa' (WhatsApp) */
export function buildMessages(due, today, mode = 'html') {
  const bold = (s) => (mode === 'wa' ? `*${s}*` : `<b>${s}</b>`);
  const head = `${bold('Peringatan SPO Urgent')}\n${tanggalPanjang(today)}\n${due.length} SPO perlu perhatian:`;
  const cont = `${bold('Peringatan SPO Urgent')} (lanjutan)`;
  const foot = '\nTandai selesai di aplikasi supaya pengingat berhenti.';
  const parts = due.map((d) => itemText(d, mode));
  const out = [];
  let cur = head;
  for (const p of parts) {
    if (cur.length + p.length + 2 > MAX_LEN) { out.push(cur); cur = cont; }
    cur += `\n\n${p}`;
  }
  out.push(cur + `\n${foot}`);
  return out;
}

/**
 * Cek alarm aktif yang sudah waktunya, lalu kirim ringkasan.
 * force=false (jadwal harian): lewati alarm yang hari ini sudah dikirim.
 * force=true (tombol di aplikasi): kirim semua yang aktif sekarang.
 * channel: 'all' (cron: semua kanal yang dikonfigurasi) | 'telegram' | 'whatsapp'
 */
export async function runAlarmDigest({ force = false, channel = 'all', userToken = '' } = {}) {
  const db = admin(userToken);
  const today = jakartaToday();

  const { data: alarms, error } = await db.from('alarm_spo').select('*').eq('selesai', false);
  if (error) throw new Error(error.message);
  if (!alarms.length) return { sent: 0, due: 0, message: 'Belum ada alarm aktif.' };

  const { data: rows, error: e2 } = await db.from('monitoring_orders').select(SPO_COLS).in('no_spo', alarms.map((a) => a.no_spo));
  if (e2) throw new Error(e2.message);
  const infoOf = Object.fromEntries(rows.map((r) => [r.no_spo, r]));

  const due = [];
  for (const a of alarms) {
    const info = infoOf[a.no_spo] || null;
    const basis = info ? deadlineBasis(info) : null;
    const start = a.remind_from || (basis ? addDaysISO(basis, -(a.h_minus ?? 0)) : null);
    if (!start) continue;
    if (today >= start) {
      const diff = basis ? diffDays(today, basis) : null;
      due.push({ a, info, basis, start, diff });
    }
  }
  if (!due.length) return { sent: 0, due: 0, message: 'Belum ada alarm yang masuk waktu peringatan.' };

  const todo = (force ? due : due.filter((d) => d.a.notified_on !== today))
    .sort((x, y) => (x.diff ?? 9999) - (y.diff ?? 9999) || (x.start || '').localeCompare(y.start || ''));
  if (!todo.length) return { sent: 0, due: due.length, message: 'Peringatan hari ini sudah terkirim.' };

  const wantTg = channel === 'telegram' || (channel === 'all' && hasTelegram());
  const wantWa = channel === 'whatsapp' || (channel === 'all' && hasWhatsApp());
  if (!wantTg && !wantWa) {
    throw new Error('Belum ada kanal notifikasi (Telegram / Fonnte WhatsApp) yang diatur di env.');
  }

  const delivered = [];
  const errors = [];

  if (wantTg) {
    try {
      for (const text of buildMessages(todo, today, 'html')) await sendTelegram(text);
      delivered.push('Telegram');
    } catch (e) {
      errors.push(e.message || 'Gagal kirim Telegram.');
    }
  }

  if (wantWa) {
    try {
      for (const text of buildMessages(todo, today, 'wa')) await sendWhatsApp(text);
      delivered.push('WhatsApp');
    } catch (e) {
      errors.push(e.message || 'Gagal kirim WhatsApp.');
    }
  }

  if (!delivered.length) throw new Error(errors.join(' | '));

  // tandai sudah dikirim hari ini (abaikan jika kolom notified_on belum dibuat)
  await db.from('alarm_spo').update({ notified_on: today }).in('id', todo.map((d) => d.a.id)).then(() => {}, () => {});

  const noteErr = errors.length ? ` (Gagal sebagian: ${errors.join(' | ')})` : '';
  return {
    sent: todo.length,
    due: due.length,
    channels: delivered,
    message: `Terkirim ke ${delivered.join(' & ')} (${todo.length} SPO).${noteErr}`,
  };
}
