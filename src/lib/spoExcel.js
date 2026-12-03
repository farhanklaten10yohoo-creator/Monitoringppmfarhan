import * as XLSX from 'xlsx';

// ===== Pembaca Excel untuk modul Monitoring SPO =====
// kind: 'spo_data' (file 1, Dashboard) | 'spo_stock' (file 2, Monitoring Kertas) | 'spo_file' (file 3, Monitoring File) | 'spo_master_bahan' (Master Kode Bahan)

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const isSerial = (v) => v !== null && typeof v === 'object' && '__serial' in v;

// No. SPO lengkap contoh: 016/MUC/11/2026. Nilai seperti "OL" / "EKS" = order belum masuk -> diabaikan.
const SPO_OK = /^\d+\/[A-Za-z]+\/\d+\/\d{4}/;

function readRows(ws) {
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

function parseDate(v) {
  if (v === null || v === undefined || v === '') return null;
  let serial = null;
  if (isSerial(v)) serial = v.__serial;
  else if (typeof v === 'number') serial = v;
  if (serial !== null) {
    const p = XLSX.SSF.parse_date_code(serial);
    return p && p.y >= 1990 && p.y <= 2100 ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : null;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return null;
}

function parseNum(v) {
  if (v === null || v === undefined || v === '' || isSerial(v)) return null;
  if (typeof v === 'number') return v;
  let s = String(v).trim();
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');                         // 5,189  /  1,234.5
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 5.189  /  1.234,5
  else s = s.replace(',', '.');
  s = s.replace(/[^0-9.\-]/g, '');
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

const parseText = (v) => (v === null || v === undefined || v === '' || isSerial(v) ? null : String(v).trim());
const cleanSp = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const PARSERS = { date: parseDate, num: parseNum, text: parseText };
const up = (v) => String(v ?? '').trim().toUpperCase();

const CONFIGS = {
  spo_data: {
    anchor: 'no_spo',
    fields: {
      no_sp: ['text', ['No. SP', 'No SP']],
      no_spo: ['text', ['No. SPO', 'No SPO']],
      no_subspo: ['text', ['No. SUBSPO', 'No SUBSPO']],
      tgl_spo: ['date', ['Tanggal SPO', 'Tgl SPO']],
      nama_pemesan: ['text', ['Nama Pemesan', 'Pemesan']],
      oplah: ['num', ['Oplah']],
      ukuran_jadi: ['text', ['Ukuran Jadi']],
      nama_order: ['text', ['Nama Order']],
      deadline: ['date', ['Tanggal Selesai', 'Tgl Selesai']],
      status_order: ['text', ['Status Order']],
      jenis_pekerjaan: ['text', ['Jenis Pekerjaan']],
      jumlah_hal: ['num', ['Jumlah Hal.', 'Jumlah Hal']],
      asal_kertas: ['text', ['Asal Kertas']],
      kode_bahan: ['text', ['Kode Bahan']],
      nama_bahan: ['text', ['Nama Bahan']],
      kebutuhan: ['num', ['Jumlah Keb.', 'Jumlah Keb']],
      ukuran_potong: ['text', ['Ukuran Potong']],
      mesin: ['text', ['Mesin']],
      jumlah_plat: ['num', ['Jumlah Plat']],
      jenis_cetak: ['text', ['Jenis Cetak']],
      jumlah_mata: ['num', ['Jumlah Mata']],
    },
    key: ['no_sp', 'no_subspo', 'kode_bahan'],
    fix(rec) {
      rec.no_spo = up(rec.no_spo);
      if (!SPO_OK.test(rec.no_spo)) return null;
      rec.no_sp = rec.no_sp ?? '';
      rec.no_subspo = rec.no_subspo ?? '';
      rec.kode_bahan = rec.kode_bahan ?? '';
      return rec;
    },
  },
  spo_stock: {
    anchor: 'kode_bahan',
    fields: {
      kode_bahan: ['text', ['Kode Bahan']],
      nama_bahan: ['text', ['Nama Bahan']],
      satuan: ['text', ['Satuan']],
      tata_letak: ['num', ['Tata Letak']],
      aktual: ['num', ['Aktual']],
      selisih: ['num', ['Selisih']],
      bayangan: ['num', ['Bayangan']],
      beban_spo: ['num', ['Beban SPO']],
      beban_opb: ['num', ['Beban OPB']],
    },
    key: ['kode_bahan'],
    fix(rec) {
      if (!rec.kode_bahan) return null;
      return rec;
    },
  },
  spo_master_bahan: {
    anchor: 'kode_bahan',
    required: ['kode_bahan', 'nama_bahan'],
    fields: {
      jenis_bahan: ['text', ['Jenis Bahan']],
      kode_bahan: ['text', ['Kode Bahan']],
      nama_bahan: ['text', ['Nama Bahan']],
      ukuran: ['text', ['Ukuran']],
      satuan: ['text', ['Unit', 'Satuan']],
    },
    key: ['kode_bahan'],
    fix(rec) {
      const kode = cleanSp(rec.kode_bahan);
      const namaRaw = cleanSp(rec.nama_bahan);
      const ukRaw = cleanSp(rec.ukuran);
      const uk = ukRaw && ukRaw !== '-' ? ukRaw : '';
      if (!kode || !namaRaw) return null;
      // Gabungkan kolom Nama Bahan + Ukuran (bila belum ada di akhir nama) agar cocok dengan rumus STOCK ROLL AMAN
      const nama = uk && !namaRaw.toLowerCase().endsWith(uk.toLowerCase()) ? `${namaRaw} ${uk}` : namaRaw;
      return {
        kode_bahan: kode,
        nama_bahan: nama,
        jenis_bahan: cleanSp(rec.jenis_bahan) || null,
        ukuran: uk || null,
        satuan: cleanSp(rec.satuan) || null,
      };
    },
  },
  spo_file: {
    anchor: 'no_subrpo',
    fields: {
      tgl_artwork: ['date', ['tgl_artwork']],
      tgl_selesai2: ['date', ['tgl_selesai2']],
      tgl_materi: ['date', ['tgl_materi']],
      no_subrpo: ['text', ['no_subrpo']],
      no_spo: ['text', ['no_spo']],
      nama: ['text', ['nama']],
      nama_order: ['text', ['nama_order']],
      g_order: ['text', ['g_order']],
      jml_hari: ['num', ['jml_hari']],
      pekerjaan: ['text', ['pekerjaan']],
      status_order: ['text', ['status_order']],
      jns_order: ['text', ['jns_order']],
      halaman: ['num', ['halaman']],
      no_fpms: ['text', ['no_fpms']],
      status_akhir: ['text', ['status_akhir']],
      nik_status_akhir: ['text', ['nik_status_akhir']],
      nama_lengkap: ['text', ['nama_lengkap']],
      name: ['text', ['name']],
      tgl_status_akhir: ['date', ['tgl_status_akhir']],
    },
    key: ['no_subrpo', 'pekerjaan'],
    required: ['no_spo', 'pekerjaan'],
    fix(rec) {
      rec.no_spo = up(rec.no_spo);
      if (!SPO_OK.test(rec.no_spo)) return null;       // order belum masuk -> abaikan
      rec.pekerjaan = up(rec.pekerjaan);
      if (!rec.no_subrpo || !rec.pekerjaan) return null;
      return rec;
    },
  },
};

/** -> { records, warnings, skipped, total } */
export async function parseSpoExcel(file, kind) {
  const cfg = CONFIGS[kind];
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellNF: true });
  const rows = readRows(wb.Sheets[wb.SheetNames[0]]);

  const anchorNames = cfg.fields[cfg.anchor][1].map(norm);
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    if (rows[i].some((c) => anchorNames.includes(norm(c)))) { headerIdx = i; break; }
  }
  if (headerIdx < 0) {
    throw new Error(`Kolom "${cfg.fields[cfg.anchor][1][0]}" tidak ditemukan di 30 baris pertama. Pastikan ini file yang benar.`);
  }

  const header = rows[headerIdx].map(norm);
  const idx = {};
  for (const [field, [, names]] of Object.entries(cfg.fields)) {
    idx[field] = header.findIndex((h) => names.map(norm).includes(h));
  }
  const required = cfg.required || [cfg.anchor];
  const missing = required.filter((f) => idx[f] < 0);
  if (missing.length) throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}.`);
  const warnings = Object.keys(idx).filter((f) => idx[f] < 0 && !required.includes(f));

  const map = new Map();
  let skipped = 0;
  let total = 0;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!parseText(row[idx[cfg.anchor]])) continue;
    total += 1;
    let rec = {};
    for (const [field, [type]] of Object.entries(cfg.fields)) {
      if (idx[field] < 0) continue;
      rec[field] = PARSERS[type](row[idx[field]]);
    }
    rec = cfg.fix(rec);
    if (!rec) { skipped += 1; continue; }
    map.set(cfg.key.map((k) => rec[k]).join('|'), rec); // kunci sama dalam 1 file -> baris terakhir dipakai
  }
  return { records: [...map.values()], warnings, skipped, total };
}