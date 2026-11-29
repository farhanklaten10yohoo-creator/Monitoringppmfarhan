import { supabase } from './supabase';

export const SATUAN_OPTIONS = ['METER', 'ROLL', 'PCS', 'BGKS', 'BTL', 'BOX', 'CM', 'CUP', 'DUS', 'EKS', 'GRAM', 'KG', 'KALENG', 'LEMBAR', 'MATA', 'PACK', 'RIM', 'SET'];

export function friendlyError(e) {
  if (!e) return 'Terjadi kesalahan.';
  if (e.code === '23505') return 'Data tersebut sudah ada.';
  if (e.code === '23503') return 'Data ini masih dipakai di data lain, jadi tidak bisa dihapus.';
  const msg = e.message || '';
  if (/schema cache|does not exist/i.test(msg)) return 'Tabel / fungsi BT belum ada di database. Jalankan bt.sql di Supabase dulu.';
  return msg || 'Terjadi kesalahan.';
}

async function fetchAll(table, { select = '*', orders = ['id'] } = {}) {
  const out = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    let q = supabase.from(table).select(select);
    for (const o of orders) q = q.order(o);
    const { data, error } = await q.range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

// ---------- KATEGORI ----------
export const listKategori = () => fetchAll('bt_kategori', { orders: ['urutan'] });

export async function addKategori(nama) {
  const { data, error } = await supabase.rpc('bt_add_kategori', { p_nama: nama });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

// ---------- MASTER BARANG ----------
export async function listMaster() {
  const rows = await fetchAll('bt_master', { select: '*, bt_kategori(nama, kode, urutan)', orders: ['kode_barang'] });
  return rows.map((m) => ({ ...m, kategori: m.bt_kategori?.nama ?? '', kode_kategori: m.bt_kategori?.kode ?? '' }));
}

// Ukuran digabung ke nama barang: "JAKET AL QURAN KHAFIF" + "A5" -> "JAKET AL QURAN KHAFIF A5"
export function gabungNamaUkuran(nama, ukuran) {
  const n = String(nama || '').trim().replace(/\s+/g, ' ');
  const u = String(ukuran || '').trim().replace(/\s+/g, ' ');
  if (!u) return n;
  if (` ${n.toUpperCase()}`.endsWith(` ${u.toUpperCase()}`)) return n; // sudah ada di akhir nama
  return `${n} ${u}`;
}

// Kebalikan gabungNamaUkuran: "JAKET AL QURAN A5" + "A5" -> "JAKET AL QURAN"
export function stripUkuran(nama, ukuran) {
  const n = String(nama || '').trim();
  const u = String(ukuran || '').trim();
  if (!u) return n;
  if (` ${n.toUpperCase()}`.endsWith(` ${u.toUpperCase()}`)) return n.slice(0, n.length - u.length).trim();
  return n;
}

export async function addMaster({ kategori_id, nama_barang, satuan, ukuran }) {
  const { data, error } = await supabase.rpc('bt_add_master', {
    p_kategori_id: kategori_id, p_nama: gabungNamaUkuran(nama_barang, ukuran), p_satuan: satuan, p_ukuran: ukuran && ukuran.trim() ? ukuran.trim().toUpperCase() : null,
  });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

export async function updateMaster({ id, nama_barang, satuan, ukuran }) {
  const u = ukuran && ukuran.trim() ? ukuran.trim().toUpperCase() : null;
  const { error } = await supabase.from('bt_master')
    .update({ nama_barang: gabungNamaUkuran(nama_barang, u).toUpperCase(), satuan, ukuran: u })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteMaster(id) {
  const { error } = await supabase.from('bt_master').delete().eq('id', id);
  if (error) throw error;
}

// ---------- BARANG MASUK ----------
export async function listBarangMasuk() {
  const rows = await fetchAll('bt_barang_masuk', { select: '*, bt_master(nama_barang, satuan)', orders: ['tanggal', 'no_inputan'] });
  return rows
    .map((r) => ({ ...r, nama_barang: r.bt_master?.nama_barang ?? '', satuan: r.bt_master?.satuan ?? '' }))
    .sort((a, b) => `${b.tanggal}${b.no_inputan}`.localeCompare(`${a.tanggal}${a.no_inputan}`));
}

export async function addBarangMasuk({ no_spo, kode_barang, jumlah, nama_order, pemesan }) {
  const { data, error } = await supabase.rpc('bt_add_barang_masuk', {
    p_no_spo: no_spo, p_kode_barang: kode_barang, p_jumlah: jumlah, p_nama_order: nama_order || null, p_pemesan: pemesan || null,
  });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

export async function updateBarangMasuk({ id, no_spo, kode_barang, jumlah, nama_order, pemesan }) {
  const { error } = await supabase.from('bt_barang_masuk')
    .update({ no_spo: no_spo.trim(), kode_barang, jumlah, nama_order: nama_order || null, pemesan: pemesan || null })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteBarangMasuk(id) {
  const { error } = await supabase.from('bt_barang_masuk').delete().eq('id', id);
  if (error) throw error;
}

// Cari SPO di Monitoring Order (untuk mengisi nama order & pemesan otomatis)
export async function findSpo(noSpo) {
  const { data, error } = await supabase
    .from('monitoring_orders')
    .select('no_spo, nama_order, pemesan')
    .ilike('no_spo', noSpo.trim())
    .limit(1);
  if (error) throw error;
  return data[0] || null;
}

// ---------- REKAP MONITORING ----------
export const listBtMonitoring = () => fetchAll('bt_monitoring', { orders: ['no_spo', 'kode_barang'] });

// ---------- PRATINJAU KODE (hanya tampilan; kode asli dibuat server saat disimpan) ----------
export function previewNoInputan(rows, today = new Date()) {
  const suffix = `/BT/${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getFullYear()).slice(-2)}`;
  const max = rows.reduce((m, r) => (r.no_inputan?.endsWith(suffix) ? Math.max(m, parseInt(r.no_inputan, 10) || 0) : m), 0);
  return `${String(max + 1).padStart(4, '0')}${suffix}`;
}

export function previewKodeBarang(kategori, masterRows, today = new Date()) {
  if (!kategori) return '';
  const seq = masterRows.filter((m) => m.kategori_id === kategori.id).reduce((m, r) => Math.max(m, r.seq || 0), 0) + 1;
  return `120-${String(kategori.urutan).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(seq).padStart(4, '0')}`;
}
