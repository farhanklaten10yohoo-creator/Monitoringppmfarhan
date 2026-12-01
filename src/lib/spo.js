import { supabase } from './supabase';
import { areaOf } from './utils';

export { friendlyError } from './bt';

async function fetchAll(table, orders) {
  const out = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    let q = supabase.from(table).select('*');
    for (const o of orders) q = q.order(o);
    const { data, error } = await q.range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

// ---------- DATA HALAMAN ----------
export const listSpoDashboard = () => fetchAll('spo_dashboard', ['no_spo']);
export const listSpoFile = () => fetchAll('spo_file_lines', ['no_spo', 'pekerjaan']);
export const listSpoKertas = () => fetchAll('spo_kertas', ['no_spo', 'pekerjaan', 'kode_bahan']);
export const listSpoBpcp = () => fetchAll('spo_bpcp', ['no_spo']);

// ---------- DATA PREVIEW (per SPO) ----------
async function bySpo(table, no_spo, order) {
  const { data, error } = await supabase.from(table).select('*').eq('no_spo', no_spo).order(order);
  if (error) throw error;
  return data;
}
export const listFileBySpo = (no_spo) => bySpo('spo_file_lines', no_spo, 'pekerjaan');
export const listKertasBySpo = (no_spo) => bySpo('spo_kertas', no_spo, 'pekerjaan');
export const listBpBySpo = (no_spo) => bySpo('spo_bp', no_spo, 'created_at');

// rincian satu SPO untuk kartu info di Dashboard: baris file, baris kertas, bahan penunjang, dan flag "tidak butuh BP"
export async function getSpoDetail(no_spo) {
  const [file, kertas, bp, meta] = await Promise.all([
    listFileBySpo(no_spo),
    listKertasBySpo(no_spo),
    listBpBySpo(no_spo),
    supabase.from('spo_bp_meta').select('tidak_butuh').eq('no_spo', no_spo).maybeSingle(),
  ]);
  if (meta.error) throw meta.error;
  return { file, kertas, bp, bpTidakButuh: !!meta.data?.tidak_butuh };
}

// ---------- UPLOAD ----------
const UPSERT = {
  spo_data: { table: 'spo_data', conflict: 'no_sp,no_subspo,kode_bahan' },
  spo_file: { table: 'spo_file', conflict: 'no_subrpo,pekerjaan' },
};

export async function uploadSpoRecords(kind, records) {
  const stamp = new Date().toISOString();
  if (kind === 'spo_stock') {
    const { error } = await supabase.rpc('spo_replace_stock', { p_rows: records }); // ganti total
    if (error) throw error;
  } else {
    const { table, conflict } = UPSERT[kind];
    for (let i = 0; i < records.length; i += 500) {
      const chunk = records.slice(i, i + 500).map((r) => ({ ...r, updated_at: stamp }));
      const { error } = await supabase.from(table).upsert(chunk, { onConflict: conflict });
      if (error) throw error;
    }
  }
  const { error } = await supabase.from('upload_log').upsert({ source: kind, updated_at: stamp }, { onConflict: 'source' });
  if (error) throw error;
}

// ---------- INPUT MANUAL ----------
const pk = (s) => String(s || '').trim().toUpperCase();

// catatan kosong = hapus catatan
export async function saveKetFile({ no_spo, pekerjaan, catatan }) {
  const key = { no_spo, pekerjaan: pk(pekerjaan) };
  if (!catatan) {
    const { error } = await supabase.from('spo_ket_file').delete().match(key);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('spo_ket_file').upsert({ ...key, catatan, updated_at: new Date().toISOString() }, { onConflict: 'no_spo,pekerjaan' });
  if (error) throw error;
}

export async function saveKetKertas({ no_spo, pekerjaan, kode_bahan, catatan }) {
  const key = { no_spo, pekerjaan: pk(pekerjaan), kode_bahan };
  if (!catatan) {
    const { error } = await supabase.from('spo_ket_kertas').delete().match(key);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('spo_ket_kertas').upsert({ ...key, catatan, updated_at: new Date().toISOString() }, { onConflict: 'no_spo,pekerjaan,kode_bahan' });
  if (error) throw error;
}

export async function saveCp({ no_spo, catatan }) {
  if (!catatan) {
    const { error } = await supabase.from('spo_cp').delete().eq('no_spo', no_spo);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('spo_cp').upsert({ no_spo, catatan, updated_at: new Date().toISOString() }, { onConflict: 'no_spo' });
  if (error) throw error;
}

export async function setBpTidakButuh(no_spo, tidak_butuh) {
  const { error } = await supabase.from('spo_bp_meta').upsert({ no_spo, tidak_butuh, updated_at: new Date().toISOString() }, { onConflict: 'no_spo' });
  if (error) throw error;
}

export async function addBp({ no_spo, nama, status }) {
  const { error } = await supabase.from('spo_bp').insert({ no_spo, nama: nama.trim(), status });
  if (error) throw error;
}

export async function setBpStatus(id, status) {
  const { error } = await supabase.from('spo_bp').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function deleteBp(id) {
  const { error } = await supabase.from('spo_bp').delete().eq('id', id);
  if (error) throw error;
}

// ---------- FILTER UMUM (pencarian, pemesan, area sales, periode SPO) ----------
export function commonFilter(rows, f, extraText) {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => {
    if (q && !`${r.no_spo} ${r.nama_order} ${r.nama_pemesan} ${extraText ? extraText(r) : ''}`.toLowerCase().includes(q)) return false;
    if (f.pemesan && r.nama_pemesan !== f.pemesan) return false;
    if (f.area && areaOf(r.no_spo) !== f.area) return false;
    if (f.from && (!r.tgl_spo || r.tgl_spo < f.from)) return false;
    if (f.to && (!r.tgl_spo || r.tgl_spo > f.to)) return false;
    return true;
  });
}

export const uniqueSorted = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort();