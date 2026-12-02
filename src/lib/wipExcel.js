import * as XLSX from 'xlsx';

// ===== Pembaca Excel / CSV lengkap untuk Modul Monitoring Usia WIP =====
// Mendukung .xlsx, .xls, dan .csv (pemisah ';' maupun ',') dengan baris judul di atas header,
// dua kolom bernama "PROGRES" (Kategori Utama & Detail Posisi), tanggal 2-digit tahun (17/12/24),
// serta kolom campuran TARGET SELESAI (tanggal valid vs teks kendala).

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const isSerial = (v) => v !== null && typeof v === 'object' && '__serial' in v;

/** Tokenizer CSV RFC-4180 (mendukung sel ber-quote multiline & pemisah ';' atau ',') */
function parseCsvRows(text) {
  const clean = text.replace(/^\uFEFF/, '');
  // Deteksi pemisah dari 15 baris pertama
  const sampleLines = clean.split(/\r?\n/).slice(0, 15).join('\n');
  const semiCount = (sampleLines.match(/;/g) || []).length;
  const commaCount = (sampleLines.match(/,/g) || []).length;
  const sep = semiCount >= commaCount ? ';' : ',';

  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { cur += '"'; i += 1; }
        else inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cur);
      cur = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(cur);
      cur = '';
      if (row.some((c) => String(c).trim() !== '')) rows.push(row);
      row = [];
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    if (row.some((c) => String(c).trim() !== '')) rows.push(row);
  }
  return rows;
}

function readSheetRows(ws) {
  if (!ws['!ref']) return [];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const rows = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row = [];
    let empty = true;
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      let v = null;
      if (cell && cell.t !== 'e') {
        if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) v = { __serial: cell.v };
        else v = cell.v ?? null;
      }
      if (v !== null && v !== '') empty = false;
      row.push(v);
    }
    if (!empty) rows.push(row);
  }
  return rows;
}

export function parseWipDate(v) {
  if (v === null || v === undefined || v === '') return null;
  let serial = null;
  if (isSerial(v)) serial = v.__serial;
  else if (typeof v === 'number' && v > 20000 && v < 80000) serial = v;
  if (serial !== null) {
    const p = XLSX.SSF.parse_date_code(serial);
    return p && p.y >= 1990 && p.y <= 2100 ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : null;
  }
  const s = String(v).trim();
  if (!s || s === '-') return null;

  // YYYY-MM-DD
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;

  // DD/MM/YYYY atau DD-MM-YYYY
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const d = +m[1], mo = +m[2], y = +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad(mo)}-${pad(d)}`;
  }

  // DD/MM/YY (tahun 2 digit seperti 17/12/24 -> 2024-12-17)
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2})$/);
  if (m) {
    const d = +m[1], mo = +m[2], yy = +m[3];
    const y = yy < 70 ? 2000 + yy : 1900 + yy;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad(mo)}-${pad(d)}`;
  }

  return null;
}

function parseNum(v) {
  if (v === null || v === undefined || v === '' || isSerial(v)) return null;
  if (typeof v === 'number') return v;
  let s = String(v).trim();
  if (!s || s === '-') return null;
  s = s.replace(/%/g, '').trim();
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  s = s.replace(/[^0-9.\-]/g, '');
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

/** Teks umum: ubah newline/spasi ganda jadi spasi tunggal; '-' menjadi null kecuali keepDash = true */
function cleanText(v, { keepDash = false, upper = false } = {}) {
  if (v === null || v === undefined || isSerial(v)) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (s === '-' && !keepDash) return null;
  return upper ? s.toUpperCase() : s;
}

const HEADER_ALIASES = {
  no_subrpo: ['NO. SUBRPO', 'No SUBRPO', 'No. Sub RPO', 'SUBRPO'],
  tgl_rp: ['TGL. RP', 'Tgl RP', 'Tanggal RP'],
  no_spo: ['No SPO', 'No. SPO', 'Nomor SPO'],
  nama_order: ['Nama Order'],
  oplah: ['Oplah', 'Jumlah Pesanan'],
  pemesan: ['Pemesan', 'Nama Pemesan'],
  dateline_awal: ['Dateline Awal', 'Deadline Awal', 'Deadline'],
  tgl_kertas_pertama: ['Pengeluaran Kertas Pertama', 'Kertas Pertama', 'Tgl Kertas Pertama'],
  penyerahan_awal: ['Penyerahan Barang (Awal)', 'Penyerahan Awal'],
  penyerahan_akhir: ['Penyerahan Barang (Akhir)', 'Penyerahan Akhir'],
  siap_kirim: ['Siap Kirim', 'Tgl Siap Kirim'],
  jml_siap_kirim_awal: ['Jml Siap Kirim (Awal)', 'Jumlah Siap Kirim (Awal)', 'Jml Siap Kirim'],
  total_barang_jadi: ['Total Barang Jadi', 'Barang Jadi'],
  total_kirim: ['Total Kirim', 'Kirim'],
  status_closing: ['Status Closing', 'Closing'],
  mesin_cetak_bm: ['Mesin Cetak BM', 'Mesin BM'],
  target_raw: ['TARGET SELESAI', 'Target'],
  status_bm: ['CETAK & FINISHING BM', 'Cetak Finishing BM', 'Cetak & Fin BM'], // hanya untuk menebak "BM sudah diusulkan"
  pic: ['PIC', 'Penanggung Jawab'],
  status_cover: ['PELAPIS/COVER', 'Pelapis Cover', 'Pelapis', 'Cover'],
  status_shbd: ['SHBD', 'Sheetblade', 'Sheetboard'],
  status_isi: ['ISI'],
  catatan: ['Note', 'Catatan', 'Keterangan'],
};

/**
 * Membaca file Excel (.xlsx/.xls) atau CSV (.csv) WIP.
 * Menghasilkan: { records: [{ row, prog }], warnings, total }
 */
export async function parseWipExcel(file) {
  const isCsv = /\.csv$/i.test(file.name || '');
  let rows;
  if (isCsv) {
    const text = await file.text();
    rows = parseCsvRows(text);
  } else {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellNF: true });
    rows = readSheetRows(wb.Sheets[wb.SheetNames[0]]);
  }

  const anchorTargets = HEADER_ALIASES.no_subrpo.map(norm);
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    if (rows[i].some((c) => anchorTargets.includes(norm(c)))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) {
    throw new Error('Kolom "NO. SUBRPO" tidak ditemukan di 30 baris pertama. Pastikan file sesuai format WIP.');
  }

  const header = rows[headerIdx].map(norm);
  const idx = {};
  for (const [field, names] of Object.entries(HEADER_ALIASES)) {
    const norms = names.map(norm);
    idx[field] = header.findIndex((h) => norms.includes(h));
  }

  // Deteksi dua kolom bernama "PROGRES" berdasarkan urutan kemunculannya
  const progIndices = [];
  header.forEach((h, colIdx) => {
    if (h === 'progres' || h === 'progress') progIndices.push(colIdx);
  });
  const katExplicit = header.findIndex((h) => ['kategoriprogres', 'progresutama'].includes(h));
  const detExplicit = header.findIndex((h) => ['detailprogres', 'progresdetail'].includes(h));
  idx.kategori_progres = katExplicit >= 0 ? katExplicit : (progIndices[0] ?? -1);
  idx.detail_progres = detExplicit >= 0 ? detExplicit : (progIndices[1] ?? -1);

  if (idx.no_subrpo < 0) {
    throw new Error('Kolom wajib "NO. SUBRPO" tidak ditemukan.');
  }

  const coreOptional = ['tgl_rp', 'no_spo', 'nama_order', 'oplah', 'tgl_kertas_pertama', 'total_barang_jadi', 'total_kirim'];
  const warnings = coreOptional.filter((f) => idx[f] < 0);

  const map = new Map();
  let total = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const subrpo = cleanText(r[idx.no_subrpo], { upper: true });
    if (!subrpo) continue;
    // Abaikan baris ringkasan bila bukan kode SUBRPO (kode valid umumnya mengandung '/' atau angka)
    if (!/\d/.test(subrpo)) continue;

    total += 1;
    const get = (field) => (idx[field] >= 0 ? r[idx[field]] : null);

    // Pisahkan TARGET SELESAI: tanggal valid vs keterangan teks
    const rawTarget = get('target_raw');
    const parsedTargetDate = parseWipDate(rawTarget);
    const parsedTargetKet = parsedTargetDate ? null : cleanText(rawTarget, { upper: true });

    const rowData = {
      no_subrpo: subrpo,
      tgl_rp: parseWipDate(get('tgl_rp')),
      no_spo: cleanText(get('no_spo'), { upper: true }),
      nama_order: cleanText(get('nama_order')),
      oplah: parseNum(get('oplah')) ?? 0,
      pemesan: cleanText(get('pemesan')),
      dateline_awal: parseWipDate(get('dateline_awal')),
      tgl_kertas_pertama: parseWipDate(get('tgl_kertas_pertama')),
      penyerahan_awal: parseWipDate(get('penyerahan_awal')),
      penyerahan_akhir: parseWipDate(get('penyerahan_akhir')),
      siap_kirim: parseWipDate(get('siap_kirim')),
      jml_siap_kirim_awal: parseNum(get('jml_siap_kirim_awal')) ?? 0,
      total_barang_jadi: parseNum(get('total_barang_jadi')) ?? 0,
      total_kirim: parseNum(get('total_kirim')) ?? 0,
      status_closing: cleanText(get('status_closing'), { upper: true }) || 'OPEN',
      is_active: true,
    };

    const normPart = (v) => (v === 'SELESAI' ? 'V' : v);
    const statusBm = cleanText(get('status_bm'), { keepDash: true, upper: true });
    const cover = normPart(cleanText(get('status_cover'), { keepDash: true, upper: true }));
    const shbd = normPart(cleanText(get('status_shbd'), { keepDash: true, upper: true }));
    const isi = normPart(cleanText(get('status_isi'), { keepDash: true, upper: true }));
    // BM dianggap sudah diusulkan bila salah satu kolom BM / komponen di Excel sudah terisi
    const bmDiusulkan = [statusBm, cover, shbd, isi].some((v) => v && v !== '-');

    const progData = {
      no_subrpo: subrpo,
      kategori_progres: cleanText(get('kategori_progres'), { upper: true }),
      mesin_cetak_bm: cleanText(get('mesin_cetak_bm'), { upper: true }),
      target_selesai: parsedTargetDate,
      target_ket: parsedTargetKet,
      detail_progres: cleanText(get('detail_progres'), { upper: true }),
      pic: cleanText(get('pic'), { upper: true }),
      bm_diusulkan: bmDiusulkan,
      status_cover: bmDiusulkan ? cover : null,
      status_shbd: bmDiusulkan ? shbd : null,
      status_isi: bmDiusulkan ? isi : null,
      catatan: cleanText(get('catatan')),
    };

    map.set(subrpo, { row: rowData, prog: progData });
  }

  return { records: [...map.values()], warnings, total };
}
