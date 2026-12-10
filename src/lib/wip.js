import { supabase } from './supabase';
import { areaOf, finishingOf } from './utils';
import { friendlyError as baseFriendlyError } from './bt';

const isMissingWipSchema = (e) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || e?.code === '42703' || /wip_(rows|progress|monitoring)|bm_diusulkan|urgent|column .*pic/i.test(e?.message || '');

export function friendlyWipError(e) {
  if (isMissingWipSchema(e)) {
    return 'Struktur database WIP belum lengkap. Jalankan supabase/wip_update_v2.sql (atau wip.sql untuk database baru) di Supabase > SQL Editor.';
  }
  return baseFriendlyError(e);
}

// Pilihan status komponen pemenuhan oplah (Pelapis/Cover, SHBD, Isi)
export const KOMPONEN_STATUS_OPTIONS = ['-', 'PROSES', 'V'];

export const TIER_USIA_OPTIONS = ['< 60 HARI', '60-90 HARI', '91-180 HARI', '181-365 HARI', '> 365 HARI'];

// Label untuk progres utama yang masih kosong (dipakai di filter progres)
export const PROGRES_KOSONG = '(BELUM DIISI)';

async function fetchAll(table, orders = [], onlyActive = false) {
  const out = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    let q = supabase.from(table).select('*');
    if (onlyActive) q = q.eq('is_active', true);
    for (const o of orders) {
      if (typeof o === 'string') q = q.order(o);
      else q = q.order(o.col, { ascending: o.asc ?? true });
    }
    const { data, error } = await q.range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) break;
  }
  return out;
}

/** Muat baris WIP dari view wip_monitoring (default hanya yang masih ada di tarikan terakhir) */
export async function listWipMonitoring({ includeArchived = false } = {}) {
  const data = await fetchAll(
    'wip_monitoring',
    [{ col: 'umur_wip', asc: false }, { col: 'no_subrpo', asc: true }],
    !includeArchived
  );
  return data.map((r) => ({ ...r, area_sales: areaOf(r.no_spo || ''), finishing: finishingOf(r.nama_order) }));
}

const PROG_FIELDS = [
  'kategori_progres', 'mesin_cetak_bm', 'target_selesai', 'target_ket',
  'detail_progres', 'pic', 'status_cover', 'status_shbd', 'status_isi', 'catatan',
];
const BOOL_FIELDS = ['bm_diusulkan', 'urgent', 'pengajuan_close'];

const hasAnyProg = (p) => PROG_FIELDS.some((k) => p[k] !== null && p[k] !== undefined && p[k] !== '') || p.bm_diusulkan;

/**
 * Upload hasil baca Excel WIP ke wip_rows + sinkronisasi wip_progress.
 * - overwriteProgress = false: isian di Web dipertahankan; Excel hanya mengisi kolom yang masih kosong.
 * - overwriteProgress = true : kolom progres ditimpa isi Excel (penanda Urgent & Pengajuan Close di Web tetap dijaga).
 * - archiveMissing = true    : SUBRPO lama yang tidak ada di file baru ditandai is_active = false.
 */
export async function uploadWipRecords(records, { overwriteProgress = false, archiveMissing = true } = {}) {
  const stamp = new Date().toISOString();
  const incomingKeys = new Set(records.map((r) => r.row.no_subrpo));

  let archivedCount = 0;
  if (archiveMissing) {
    const activeRows = await fetchAll('wip_rows', ['no_subrpo'], true);
    const toArchive = activeRows.map((x) => x.no_subrpo).filter((k) => !incomingKeys.has(k));
    archivedCount = toArchive.length;
    for (let i = 0; i < toArchive.length; i += 300) {
      const { error } = await supabase
        .from('wip_rows')
        .update({ is_active: false, updated_at: stamp })
        .in('no_subrpo', toArchive.slice(i, i + 300));
      if (error) throw error;
    }
  }

  for (let i = 0; i < records.length; i += 400) {
    const chunk = records.slice(i, i + 400).map((r) => ({ ...r.row, updated_at: stamp }));
    const { error } = await supabase.from('wip_rows').upsert(chunk, { onConflict: 'no_subrpo' });
    if (error) throw error;
  }

  const existingMap = new Map((await fetchAll('wip_progress', ['no_subrpo'])).map((p) => [p.no_subrpo, p]));
  const progUpserts = [];

  for (const { prog } of records) {
    const prev = existingMap.get(prog.no_subrpo);
    if (!prev) {
      if (hasAnyProg(prog)) progUpserts.push({ ...prog, urgent: false, pengajuan_close: false, updated_at: stamp });
    } else if (overwriteProgress) {
      progUpserts.push({ ...prog, urgent: !!prev.urgent, pengajuan_close: !!prev.pengajuan_close, updated_at: stamp });
    } else {
      let changed = false;
      const merged = {
        no_subrpo: prog.no_subrpo,
        urgent: !!prev.urgent,
        pengajuan_close: !!prev.pengajuan_close,
        bm_diusulkan: !!prev.bm_diusulkan || !!prog.bm_diusulkan,
      };
      if (merged.bm_diusulkan !== !!prev.bm_diusulkan) changed = true;
      for (const k of PROG_FIELDS) {
        const cur = prev[k];
        const next = prog[k];
        if ((cur === null || cur === undefined || cur === '') && next !== null && next !== undefined && next !== '') {
          merged[k] = next;
          changed = true;
        } else {
          merged[k] = cur ?? null;
        }
      }
      if (changed) progUpserts.push({ ...merged, updated_at: stamp });
    }
  }

  for (let i = 0; i < progUpserts.length; i += 400) {
    const { error } = await supabase.from('wip_progress').upsert(progUpserts.slice(i, i + 400), { onConflict: 'no_subrpo' });
    if (error) throw error;
  }

  const { error: logErr } = await supabase.from('upload_log').upsert({ source: 'wip', updated_at: stamp }, { onConflict: 'source' });
  if (logErr) throw logErr;

  return { updated: records.length, archived: archivedCount, progSynced: progUpserts.length };
}

/** Hitung jumlah SUBRPO lama yang sedang terarsip (is_active = false) */
export async function countArchivedWip() {
  const { count, error } = await supabase
    .from('wip_rows')
    .select('no_subrpo', { count: 'exact', head: true })
    .eq('is_active', false);
  if (error) {
    if (isMissingTable(error)) return 0;
    throw error;
  }
  return count ?? 0;
}

/** Hapus permanen seluruh SUBRPO yang terarsip (is_active = false) beserta progresnya */
export async function purgeArchivedWip() {
  const keys = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from('wip_rows')
      .select('no_subrpo')
      .eq('is_active', false)
      .order('no_subrpo')
      .range(from, from + size - 1);
    if (error) throw error;
    keys.push(...data.map((r) => r.no_subrpo));
    if (data.length < size) break;
  }
  if (!keys.length) return { deleted: 0 };

  for (let i = 0; i < keys.length; i += 300) {
    const chunk = keys.slice(i, i + 300);
    const { error: pErr } = await supabase.from('wip_progress').delete().in('no_subrpo', chunk);
    if (pErr) throw pErr;
    const { error: rErr } = await supabase.from('wip_rows').delete().in('no_subrpo', chunk);
    if (rErr) throw rErr;
  }
  return { deleted: keys.length };
}

/** Simpan / perbarui progres manual satu SUBRPO dari modal */
export async function saveWipProgress(no_subrpo, patch) {
  const payload = { no_subrpo: String(no_subrpo || '').trim().toUpperCase(), updated_at: new Date().toISOString() };
  for (const k of PROG_FIELDS) if (k in patch) payload[k] = patch[k] === '' ? null : patch[k];
  for (const k of BOOL_FIELDS) if (k in patch) payload[k] = !!patch[k];
  const { error } = await supabase.from('wip_progress').upsert(payload, { onConflict: 'no_subrpo' });
  if (error) throw error;
}

/** Ubah satu penanda (urgent / pengajuan_close / bm_diusulkan) langsung dari tabel */
export async function setWipFlag(no_subrpo, field, value) {
  if (!BOOL_FIELDS.includes(field)) throw new Error(`Penanda tidak dikenal: ${field}`);
  const { error } = await supabase
    .from('wip_progress')
    .upsert({ no_subrpo: String(no_subrpo || '').trim().toUpperCase(), [field]: !!value, updated_at: new Date().toISOString() }, { onConflict: 'no_subrpo' });
  if (error) throw error;
}

/** Kosongkan seluruh isian progres manual suatu SUBRPO */
export async function clearWipProgress(no_subrpo) {
  const { error } = await supabase.from('wip_progress').delete().eq('no_subrpo', no_subrpo);
  if (error) throw error;
}

// ---------- KLASIFIKASI ----------

const up = (v) => String(v || '').trim().toUpperCase();

export const isBatalSpo = (r) => up(r.detail_progres) === 'BATAL SPO' || up(r.kategori_progres) === 'BATAL SPO';

/** Cek apakah No SPO sudah lengkap (mis. 359/PRO/10/2024 atau 06-OC-X-25-08) vs tidak lengkap (hanya kode seperti OL, EKS, OG, PWJ, atau kosong) */
export const isCompleteSpo = (no_spo) => /^\d+\s*[\/\-]\s*[A-Za-z0-9]+/.test(String(no_spo || '').trim());
export const isIncompleteSpo = (r) => !isCompleteSpo(r?.no_spo);

/** SPO yang dianggap CLOSED: progres CLOSE/CLOSED, status closing sistem CLOSE/CLOSED, atau sudah tidak ada di tarikan terbaru */
export const isClosedRow = (r) =>
  up(r.detail_progres).startsWith('CLOSE') ||
  up(r.kategori_progres).startsWith('CLOSE') ||
  up(r.status_closing).startsWith('CLOSE') ||
  r.is_active === false;

const partOk = (v) => !v || v === '-' || up(v) === 'V';

/** BM sudah diusulkan & semua komponen (Pelapis/Cover, SHBD, Isi) sudah V atau tidak dibutuhkan (-) */
export const isKomponenSiap = (r) => !!r.bm_diusulkan && partOk(r.status_cover) && partOk(r.status_shbd) && partOk(r.status_isi);

export const progresKey = (r) => (r.kategori_progres && r.kategori_progres !== '?' ? r.kategori_progres : PROGRES_KOSONG);

/**
 * Filter umum halaman WIP. Semua kunci opsional:
 * q, pemesan, area, tier, kategori (pilih satu), progVals + progMode ('show'|'hide'),
 * kurang5, hideBatal, from, to
 */
export function filterWipRows(rows, f) {
  const q = (f.q || '').trim().toLowerCase();
  const progSet = f.progVals?.length ? new Set(f.progVals) : null;
  return rows.filter((r) => {
    if (f.hideBatal && isBatalSpo(r)) return false;
    if (f.hideTanpaKertas && !r.tgl_kertas_pertama) return false;
    if (f.spoMode === 'lengkap' && !isCompleteSpo(r.no_spo)) return false;
    if (f.spoMode === 'tidak' && isCompleteSpo(r.no_spo)) return false;
    if (q) {
      const hay = `${r.no_subrpo} ${r.no_spo || ''} ${r.nama_order || ''} ${r.pemesan || ''} ${r.kategori_progres || ''} ${r.detail_progres || ''} ${r.pic || ''} ${r.mesin_cetak_bm || ''} ${r.target_ket || ''} ${r.catatan || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.pemesan && r.pemesan !== f.pemesan) return false;
    if (f.area && r.area_sales !== f.area) return false;
    if (f.finishing && r.finishing !== f.finishing) return false;
    if (f.tier && r.tier_usia !== f.tier) return false;
    if (f.kategori && progresKey(r) !== f.kategori) return false;
    if (progSet) {
      const has = progSet.has(progresKey(r));
      if (f.progMode === 'hide' ? has : !has) return false;
    }
    if (f.kurang5) {
      const pct = Number(r.persen_kurang || 0);
      if (!(Number(r.oplah || 0) > 0 && pct <= 5)) return false;
    }
    if (f.from && (!r.tgl_acuan_umur || r.tgl_acuan_umur < f.from)) return false;
    if (f.to && (!r.tgl_acuan_umur || r.tgl_acuan_umur > f.to)) return false;
    return true;
  });
}

export const uniqueWipSorted = (rows, key) =>
  [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'id'));

/** Daftar pilihan progres utama (dari kolom kategori_progres, termasuk "(BELUM DIISI)") */
export const progresOptions = (rows) => {
  const list = uniqueWipSorted(rows, 'kategori_progres').filter((x) => x !== '?');
  return rows.some((r) => progresKey(r) === PROGRES_KOSONG) ? [PROGRES_KOSONG, ...list] : list;
};
