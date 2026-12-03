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
  spo_master_bahan: { table: 'spo_master_bahan', conflict: 'kode_bahan' },
};

export async function uploadSpoRecords(kind, records) {
  const stamp = new Date().toISOString();
  if (kind === 'spo_stock') {
    // Pertahankan kode bahan manual yang belum muncul di file Excel stock baru (stok = 0)
    const manual = await listManualStock().catch(() => []);
    const seen = new Set(records.map((r) => String(r.kode_bahan || '').trim()));
    const extras = [];
    for (const m of manual) {
      const kode = String(m.kode_bahan || '').trim();
      if (!kode || seen.has(kode)) continue;
      seen.add(kode);
      extras.push({
        kode_bahan: kode,
        nama_bahan: m.nama_bahan,
        satuan: null,
        tata_letak: null,
        aktual: 0,
        selisih: null,
        bayangan: 0,
        beban_spo: null,
        beban_opb: null,
      });
    }
    const merged = extras.length ? [...records, ...extras] : records;
    const { error } = await supabase.rpc('spo_replace_stock', { p_rows: merged }); // ganti total + jaga kode manual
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

// ---------- TAMBAH KODE BAHAN MANUAL (MONITORING KERTAS) ----------
const isMissingTable = (e) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /does not exist|schema cache/i.test(e?.message || '');

const isManualStockRow = (r) =>
  !!r &&
  r.satuan === null &&
  r.tata_letak === null &&
  r.selisih === null &&
  r.beban_spo === null &&
  r.beban_opb === null &&
  Number(r.aktual ?? 0) === 0 &&
  Number(r.bayangan ?? 0) === 0;

/** Parsing nama kertas mengikuti rumus persis di view PostgreSQL spo_stock_parsed */
export function parseNamaKertas(nama) {
  const s = String(nama || '').trim();
  if (!s) return { is_roll: false, jenis: '', gsm: null, dim1: null, dim2: null, last_num: null };
  const is_roll = /\broll\b/i.test(s);
  const jenis = s
    .replace(/\s+\d+([.,]\d+)?\s*gr\b.*$/i, '')
    .replace(/\s+roll\b/i, '')
    .trim()
    .toLowerCase();
  const gm = s.match(/(\d+(?:[.,]\d+)?)\s*gr\b/i);
  const gsm = gm ? Number(gm[1].replace(',', '.')) : null;
  const dm = s.match(/(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)(?:\s+[a-z]+)?\s*$/i);
  const dim1 = dm ? Number(dm[1].replace(',', '.')) : null;
  const dim2 = dm ? Number(dm[2].replace(',', '.')) : null;
  const lm = s.match(/(\d+(?:[.,]\d+)?)\s*$/);
  const last_num = lm ? Number(lm[1].replace(',', '.')) : null;
  return { is_roll, jenis, gsm, dim1, dim2, last_num };
}

/** Cek kecocokan nama kertas dengan daftar stock roll yang aktual > 0 (sesuai logika view spo_kertas) */
export function matchRollStock(nama, rolls = []) {
  const parsed = parseNamaKertas(nama);
  if (!parsed.jenis || parsed.gsm === null || parsed.dim1 === null) return { parsed, matches: [] };
  const matches = rolls.filter((rl) =>
    rl.is_roll !== false &&
    String(rl.jenis || '').toLowerCase() === parsed.jenis &&
    Number(rl.gsm) === parsed.gsm &&
    (Number(rl.last_num) === parsed.dim1 || Number(rl.last_num) === parsed.dim2) &&
    Number(rl.aktual || 0) > 0
  );
  return { parsed, matches };
}

export async function listAvailableRolls() {
  const { data, error } = await supabase
    .from('spo_stock_parsed')
    .select('kode_bahan, nama_bahan, aktual, jenis, gsm, last_num')
    .eq('is_roll', true)
    .gt('aktual', 0)
    .order('nama_bahan');
  if (error) throw error;
  return data || [];
}

export async function getMasterBahanCount() {
  const { count, error } = await supabase
    .from('spo_master_bahan')
    .select('kode_bahan', { count: 'exact', head: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return count ?? 0;
}

export async function listManualStock() {
  const { data, error } = await supabase
    .from('spo_stock_manual')
    .select('kode_bahan, nama_bahan, updated_at')
    .order('updated_at', { ascending: false });
  if (!error) return data || [];
  if (!isMissingTable(error)) throw error;
  // Fallback jika tabel spo_stock_manual belum dijalankan di Supabase: baca baris manual (stok 0) dari spo_stock
  const { data: rows, error: fbErr } = await supabase
    .from('spo_stock')
    .select('kode_bahan, nama_bahan, satuan, tata_letak, aktual, selisih, bayangan, beban_spo, beban_opb')
    .eq('aktual', 0)
    .is('satuan', null)
    .is('tata_letak', null)
    .order('kode_bahan');
  if (fbErr) throw fbErr;
  return (rows || []).filter(isManualStockRow).map((r) => ({ kode_bahan: r.kode_bahan, nama_bahan: r.nama_bahan }));
}

export async function saveManualStock({ kode_bahan, nama_bahan }) {
  const kode = String(kode_bahan || '').trim();
  const nama = String(nama_bahan || '').trim();
  if (!kode) throw new Error('Kode bahan wajib diisi.');
  if (!nama) throw new Error('Nama kertas wajib diisi.');

  const { data: existing, error: selErr } = await supabase
    .from('spo_stock')
    .select('kode_bahan, aktual')
    .eq('kode_bahan', kode)
    .maybeSingle();
  if (selErr) throw selErr;

  if (existing) {
    // Jangan menimpa angka stok yang sudah ada dari Excel; cukup perbarui nama kertasnya
    const { error: updErr } = await supabase.from('spo_stock').update({ nama_bahan: nama }).eq('kode_bahan', kode);
    if (updErr) throw updErr;
  } else {
    // Masukkan ke spo_stock dengan stok 0 supaya nama terisi dan logika stock roll di view spo_kertas berjalan
    const { error: insErr } = await supabase.from('spo_stock').insert({
      kode_bahan: kode,
      nama_bahan: nama,
      satuan: null,
      tata_letak: null,
      aktual: 0,
      selisih: null,
      bayangan: 0,
      beban_spo: null,
      beban_opb: null,
    });
    if (insErr) throw insErr;
  }

  // Catat di spo_stock_manual (jika tabel sudah dibuat) agar tidak hilang saat upload ulang Excel stock
  const { error: manErr } = await supabase
    .from('spo_stock_manual')
    .upsert({ kode_bahan: kode, nama_bahan: nama, updated_at: new Date().toISOString() }, { onConflict: 'kode_bahan' });
  if (manErr && !isMissingTable(manErr)) throw manErr;

  return { kode_bahan: kode, nama_bahan: nama, existed: !!existing };
}

export async function deleteManualStock(kode_bahan) {
  const kode = String(kode_bahan || '').trim();
  const { error: manErr } = await supabase.from('spo_stock_manual').delete().eq('kode_bahan', kode);
  if (manErr && !isMissingTable(manErr)) throw manErr;

  const { data: row, error: selErr } = await supabase
    .from('spo_stock')
    .select('kode_bahan, satuan, tata_letak, aktual, selisih, bayangan, beban_spo, beban_opb')
    .eq('kode_bahan', kode)
    .maybeSingle();
  if (selErr) throw selErr;
  if (row && isManualStockRow(row)) {
    const { error: delErr } = await supabase.from('spo_stock').delete().eq('kode_bahan', kode);
    if (delErr) throw delErr;
  }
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