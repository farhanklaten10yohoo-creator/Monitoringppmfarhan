import { supabase } from './supabase';
import { COLUMN_ALIASES, EXCLUDE_NAME_KEYWORDS } from './config';

async function fetchAll(table) {
  const out = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase.from(table).select('*').order('no_spo').range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

// Seluruh penggabungan sumda + ppic + progres dilakukan di VIEW "monitoring_orders" (lihat supabase/schema.sql)
export async function loadMonitoringData() {
  const [rawRows, prog] = await Promise.all([fetchAll('monitoring_orders'), fetchAll('progress_orders')]);
  const updatedAt = new Map(prog.map((p) => [p.no_spo, p.updated_at]));
  const rows = rawRows.map((r) => ({ ...r, progress_updated_at: updatedAt.get(r.no_spo) ?? null }));
  const excluded = EXCLUDE_NAME_KEYWORDS.map((k) => k.toLowerCase().replace(/\s+/g, ' ').trim());
  return rows
    .filter((r) => {
      const name = String(r.nama_order || '').toLowerCase().replace(/\s+/g, ' ');
      return !excluded.some((k) => k && name.includes(k));
    })
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
}

export async function uploadRecords(kind, records) {
  const table = kind === 'sumda' ? 'sumda_rows' : 'ppic_rows';
  const onConflict = COLUMN_ALIASES[kind].keys.join(',');
  const stamp = new Date().toISOString();
  for (let i = 0; i < records.length; i += 500) {
    const chunk = records.slice(i, i + 500).map((r) => ({ ...r, updated_at: stamp }));
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) throw error;
  }
  const { error } = await supabase.from('upload_log').upsert({ source: kind, updated_at: stamp }, { onConflict: 'source' });
  if (error) throw error;
}

export async function getLastUpdate(kind) {
  const { data } = await supabase.from('upload_log').select('updated_at').eq('source', kind).maybeSingle();
  return data?.updated_at ?? null;
}

export async function saveProgress({ no_spo, progress, keterangan }) {
  const row = { no_spo, keterangan: keterangan || null, updated_at: new Date().toISOString() };
  if (progress) row.progress = progress; // kosong = progres lama dipertahankan
  const { error } = await supabase.from('progress_orders').upsert(row, { onConflict: 'no_spo' });
  if (error) throw error;
}

export async function deleteProgress(no_spo) {
  const { error } = await supabase.from('progress_orders').delete().eq('no_spo', no_spo);
  if (error) throw error;
}

// ====== CATATAN (lonceng) ======
export async function listNotes(modul = 'order') {
  const { data, error } = await supabase.from('catatan').select('*').eq('modul', modul).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function addNote({ isi, no_spo, modul = 'order' }) {
  const { data, error } = await supabase.from('catatan').insert({ isi, no_spo: no_spo || null, modul }).select().single();
  if (error) throw error;
  return data;
}

export async function setNoteDone(id, selesai) {
  const { error } = await supabase.from('catatan').update({ selesai, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function deleteNote(id) {
  const { error } = await supabase.from('catatan').delete().eq('id', id);
  if (error) throw error;
}

// ====== ALARM SPO URGENT (lonceng) ======
const SPO_COLS = 'no_spo,nama_order,deadline,deadline_revisi,oplah,kirim';
const likeEscape = (v) => String(v).replace(/[\\%_]/g, (c) => `\\${c}`);

export async function listAlarms() {
  const { data, error } = await supabase.from('alarm_spo').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
// satu SPO = satu alarm; menyimpan ulang akan memperbarui tanggal aktif (remind_from) dan mengaktifkan kembali
export async function addAlarm({ no_spo, remind_from, h_minus = 0, catatan }) {
  const row = {
    no_spo,
    remind_from: remind_from || null,
    h_minus: Number.isFinite(Number(h_minus)) ? Number(h_minus) : 0,
    catatan: catatan || null,
    selesai: false,
    notified_on: null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('alarm_spo').upsert(row, { onConflict: 'no_spo' }).select().single();
  if (error) throw error;
  return data;
}
export async function setAlarmDone(id, selesai) {
  const { error } = await supabase.from('alarm_spo').update({ selesai, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
export async function deleteAlarm(id) {
  const { data, error } = await supabase.from('alarm_spo').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Alarm gagal dihapus dari database (periksa izin hapus tabel alarm_spo).');
}
// info SPO (deadline dll) untuk daftar alarm -> { [no_spo]: baris }
export async function getSpoInfo(nos) {
  if (!nos.length) return {};
  const { data, error } = await supabase.from('monitoring_orders').select(SPO_COLS).in('no_spo', nos);
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.no_spo, r]));
}
// saran SPO saat mengetik di form alarm
export async function searchSpo(q) {
  const { data, error } = await supabase.from('monitoring_orders').select(SPO_COLS).ilike('no_spo', `%${likeEscape(q)}%`).order('deadline', { ascending: false }).limit(6);
  if (error) throw error;
  return data;
}
// cocokkan No SPO persis (tanpa memperhatikan huruf besar/kecil)
export async function findSpoExact(no) {
  const { data, error } = await supabase.from('monitoring_orders').select(SPO_COLS).ilike('no_spo', likeEscape(no)).limit(1);
  if (error) throw error;
  return data[0] || null;
}

// integrasi kartu info Monitoring Order: status File/Kertas/BP (dari Monitoring SPO) + kategori Barang Titipan
export async function getOrderExtraInfo(no_spo) {
  const key = String(no_spo || '').trim();
  if (!key) return { spo: null, btKategori: [] };
  const pat = likeEscape(key);
  const [spoRes, btRes] = await Promise.all([
    supabase.from('spo_dashboard').select('status_file,status_kertas,status_bp').ilike('no_spo', pat).limit(1),
    supabase.from('bt_monitoring').select('jenis_barang').ilike('no_spo', pat),
  ]);
  const spo = !spoRes.error && spoRes.data?.[0] ? spoRes.data[0] : null;
  const btKategori = !btRes.error && btRes.data
    ? [...new Set(btRes.data.map((r) => String(r.jenis_barang || '').trim()).filter(Boolean))]
    : [];
  return { spo, btKategori };
}

// kirim ringkasan alarm ke Telegram / WhatsApp sekarang (atau pesan tes) lewat route server
export async function notifyAlarm({ test = false, channel = 'telegram' } = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sesi login habis, silakan login ulang.');
  const res = await fetch('/api/alarm/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ test, channel }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Gagal mengirim ke ${channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'}.`);
  return j;
}
export const notifyTelegram = (opts) => notifyAlarm({ ...opts, channel: 'telegram' });
