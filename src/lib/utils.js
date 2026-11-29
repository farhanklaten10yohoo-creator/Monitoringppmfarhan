import { AREA_RULES, USE_REVISI_FOR_STATUS } from './config';

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const toUTC = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

// selisih hari: (b - a)
export const diffDays = (aISO, bISO) => Math.round((toUTC(bISO) - toUTC(aISO)) / 86400000);

export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
export function fmtLong(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}
export function fmtUpdate(isoTs) {
  if (!isoTs) return '-';
  const d = new Date(isoTs);
  return `${d.getDate()} ${MONTHS_EN[d.getMonth()]}, ${d.getFullYear()}`;
}
export const fmtNum = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toLocaleString('id-ID'));

export function areaOf(spo) {
  const up = String(spo || '').toUpperCase();
  const parts = up.split('/');
  const seg = parts.length > 1 ? parts[1].trim() : up;
  for (const target of [seg, up]) {
    for (const [code, label] of AREA_RULES) if (target.includes(code)) return label;
  }
  return 'LAINNYA';
}

export function finishingOf(nama) {
  const n = String(nama || '').toUpperCase();
  if (n.includes('BUKU TULIS')) return 'BUKU TULIS';
  if (n.includes('HARDCOVER')) return 'HARDCOVER';
  if (/\bMAP\b/.test(n)) return 'MAP';
  if (n.includes('LEAFLET')) return 'LEAFLET';
  return 'GENERAL';
}

export const jenisOf = (nama) => (String(nama || '').toUpperCase().includes('PROOF') ? 'PROOF' : 'REGULAR');

// Tambah kolom turunan: area, finishing, jenis, diff, status_dl, tone
export function enrich(r) {
  const today = todayISO();
  const basis = USE_REVISI_FOR_STATUS && r.deadline_revisi ? r.deadline_revisi : r.deadline;
  const diff = basis ? diffDays(today, basis) : null;
  let status_dl = '', tone = '';
  if (diff !== null) {
    if (diff < 0) { status_dl = `Terlewat ${-diff} Hari`; tone = 'late'; }
    else if (diff === 0) { status_dl = 'Hari ini'; tone = 'today'; }
    else { status_dl = `${diff} Hari lagi`; tone = 'ok'; }
  }
  return {
    ...r,
    area: areaOf(r.no_spo),
    finishing: finishingOf(r.nama_order),
    jenis: jenisOf(r.nama_order),
    diff, status_dl, tone,
  };
}
