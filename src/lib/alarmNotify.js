// KHUSUS SERVER (dipakai oleh route API). Jangan di-import dari komponen client:
// file ini memakai SUPABASE_SERVICE_ROLE_KEY dan token bot Telegram yang tidak boleh sampai ke browser.
import { createClient } from '@supabase/supabase-js';
import { diffDays, deadlineBasis, fmtLong } from './utils';

const SPO_COLS = 'no_spo,nama_order,deadline,deadline_revisi';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MAX_LEN = 3500; // batas Telegram 4096 karakter per pesan, sisakan ruang

// tanggal hari ini menurut WIB (server Vercel berjalan di UTC)
export const jakartaToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diatur di Vercel.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Kirim teks ke semua chat id (pisahkan dengan koma di TELEGRAM_CHAT_ID: boleh pribadi dan grup) */
export async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = (process.env.TELEGRAM_CHAT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!token || !chatIds.length) throw new Error('TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diatur di Vercel.');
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

export const sendTest = () => sendTelegram('<b>Tes koneksi Alarm SPO berhasil.</b>\nPeringatan SPO urgent akan dikirim ke chat ini.');

function tanggalPanjang(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${fmtLong(iso)}`;
}

function itemText({ a, info, basis, diff }) {
  const icon = diff <= 0 ? '🔴' : diff <= 3 ? '🟠' : '🟡';
  const sisa = diff < 0 ? `Terlewat ${-diff} hari` : diff === 0 ? 'Deadline HARI INI' : `${diff} hari lagi`;
  const lines = [`${icon} <b>${esc(a.no_spo)}</b> (H-${a.h_minus})`];
  if (info?.nama_order) lines.push(esc(info.nama_order));
  lines.push(`Deadline ${fmtLong(basis)} · <b>${sisa}</b>`);
  if (a.catatan) lines.push(`Catatan: ${esc(a.catatan)}`);
  return lines.join('\n');
}

/** Susun pesan; dipecah jika terlalu panjang */
export function buildMessages(due, today) {
  const head = `<b>Peringatan SPO Urgent</b>\n${tanggalPanjang(today)}\n${due.length} SPO perlu perhatian:`;
  const foot = '\nTandai selesai di aplikasi supaya pengingat berhenti.';
  const parts = due.map(itemText);
  const out = [];
  let cur = head;
  for (const p of parts) {
    if (cur.length + p.length + 2 > MAX_LEN) { out.push(cur); cur = '<b>Peringatan SPO Urgent</b> (lanjutan)'; }
    cur += `\n\n${p}`;
  }
  out.push(cur + `\n${foot}`);
  return out;
}

/**
 * Cek alarm aktif yang sudah waktunya, lalu kirim ringkasan ke Telegram.
 * force=false (jadwal harian): lewati alarm yang hari ini sudah dikirim.
 * force=true (tombol di aplikasi): kirim semua yang aktif sekarang.
 */
export async function runAlarmDigest({ force = false } = {}) {
  const db = admin();
  const today = jakartaToday();

  const { data: alarms, error } = await db.from('alarm_spo').select('*').eq('selesai', false);
  if (error) throw new Error(error.message);
  if (!alarms.length) return { sent: 0, due: 0, message: 'Belum ada alarm aktif.' };

  const { data: rows, error: e2 } = await db.from('monitoring_orders').select(SPO_COLS).in('no_spo', alarms.map((a) => a.no_spo));
  if (e2) throw new Error(e2.message);
  const infoOf = Object.fromEntries(rows.map((r) => [r.no_spo, r]));

  const due = [];
  for (const a of alarms) {
    const info = infoOf[a.no_spo];
    const basis = info ? deadlineBasis(info) : null;
    if (!basis) continue;
    const diff = diffDays(today, basis);
    if (diff <= a.h_minus) due.push({ a, info, basis, diff });
  }
  if (!due.length) return { sent: 0, due: 0, message: 'Belum ada alarm yang masuk waktu peringatan.' };

  const todo = (force ? due : due.filter((d) => d.a.notified_on !== today)).sort((x, y) => x.diff - y.diff);
  if (!todo.length) return { sent: 0, due: due.length, message: 'Peringatan hari ini sudah terkirim.' };

  for (const text of buildMessages(todo, today)) await sendTelegram(text);

  // tandai sudah dikirim hari ini (abaikan jika kolom notified_on belum dibuat)
  await db.from('alarm_spo').update({ notified_on: today }).in('id', todo.map((d) => d.a.id)).then(() => {}, () => {});
  return { sent: todo.length, due: due.length, message: `Terkirim ke Telegram (${todo.length} SPO).` };
}
