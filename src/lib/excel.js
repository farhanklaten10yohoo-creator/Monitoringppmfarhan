import * as XLSX from 'xlsx';
import { COLUMN_ALIASES } from './config';

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const isSerial = (v) => v !== null && typeof v === 'object' && '__serial' in v;

/** Baca sheet jadi array baris. Sel tanggal -> {__serial}, sel error (#VALUE!) -> null */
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
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null; // "KAPASITAS", "-", dll -> kosong
}

function parseNum(v) {
  if (v === null || v === undefined || v === '' || isSerial(v)) return null;
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace(/\./g, '').replace(',', '.').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

function parseText(v) {
  if (v === null || v === undefined || v === '' || isSerial(v)) return null;
  return String(v).trim();
}

/**
 * "Jumlah Pesanan" berformat "kirim / oplah" (mis. "414 / 515", oplah = 515).
 * Excel sering salah mengubahnya jadi tanggal ("2 / 18" -> 18-Feb, "7 / 55" -> Jul-55),
 * jadi dipulihkan lagi dari nilai tanggalnya.
 */
function parsePesanan(v) {
  if (v === null || v === undefined || v === '') return { oplah: null, raw: null };
  if (isSerial(v)) {
    const p = XLSX.SSF.parse_date_code(v.__serial);
    if (!p) return { oplah: null, raw: null };
    let b = p.d;
    if (p.y >= 1930 && p.y <= 1999) b = p.y - 1900;
    else if (p.d === 1 && p.y > new Date().getFullYear() + 1) b = p.y - 2000;
    return { oplah: b, raw: `${p.m} / ${b}` };
  }
  if (typeof v === 'number') return { oplah: v, raw: String(v) };
  const s = String(v).trim();
  const m = s.match(/^([\d.,]+)\s*\/\s*([\d.,]+)$/);
  return { oplah: parseNum(m ? m[2] : s), raw: s };
}

const PARSERS = { date: parseDate, num: parseNum, text: parseText };

/** kind: 'sumda' | 'ppic' -> { records, warnings } */
export async function parseExcel(file, kind) {
  const cfg = COLUMN_ALIASES[kind];
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellNF: true });
  const rows = readRows(wb.Sheets[wb.SheetNames[0]]);

  const spoNames = cfg.fields.no_spo.names.map(norm);
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    if (rows[i].some((c) => spoNames.includes(norm(c)))) { headerIdx = i; break; }
  }
  if (headerIdx < 0) throw new Error('Kolom "No SPO" tidak ditemukan di 30 baris pertama. Cek COLUMN_ALIASES di src/lib/config.js');

  const header = rows[headerIdx].map(norm);
  const idx = {};
  for (const [field, def] of Object.entries(cfg.fields)) {
    idx[field] = header.findIndex((h) => def.names.map(norm).includes(h));
  }
  const missingReq = cfg.required.filter((f) => idx[f] < 0);
  if (missingReq.length) throw new Error(`Kolom wajib tidak ditemukan: ${missingReq.join(', ')}. Cek COLUMN_ALIASES di src/lib/config.js`);
  const warnings = Object.keys(idx).filter((f) => idx[f] < 0 && !cfg.required.includes(f));

  const map = new Map();
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const spo = parseText(row[idx.no_spo]);
    if (!spo) continue;
    const rec = {};
    for (const [field, def] of Object.entries(cfg.fields)) {
      if (idx[field] < 0) continue;
      if (def.type === 'pesanan') {
        const r = parsePesanan(row[idx[field]]);
        rec[field] = r.oplah;
        rec.jumlah_pesanan_raw = r.raw;
      } else {
        rec[field] = PARSERS[def.type](row[idx[field]]);
      }
    }
    rec.no_spo = spo;
    for (const k of cfg.keys) rec[k] = rec[k] ?? ''; // kunci tidak boleh null
    map.set(cfg.keys.map((k) => rec[k]).join('|'), rec); // kunci sama dalam 1 file -> baris terakhir dipakai
  }
  return { records: [...map.values()], warnings };
}
