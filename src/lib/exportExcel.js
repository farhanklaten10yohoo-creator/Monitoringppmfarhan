// Export tabel ke Excel (.xlsx) yang rapi: judul, info filter, header berwarna, zebra, format angka/tanggal,
// freeze header, autofilter, siap cetak. Memakai library "exceljs" (dimuat hanya saat tombol Excel diklik).

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BORDER = { style: 'thin', color: { argb: 'FFCFCFEA' } };
const BORDERS = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };

function toDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
}

/**
 * columns: [{ header, type: 'text'|'num'|'date', align: 'left'|'center'|'right', width, value(row), color(row) }]
 * filters: array teks deskripsi filter aktif
 */
export async function exportToExcel({ title, filters = [], columns, rows, filename, sheetName = 'Rekap' }) {
  const n = columns.length;
  if (!n) return;

  const mod = await import('exceljs');
  const ExcelJS = mod.default || mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Aplikasi Monitoring';
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName.slice(0, 31));

  const now = new Date();
  const printed = `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  // ---- blok judul & info ----
  const info = [
    { text: title, font: { bold: true, size: 15, color: { argb: 'FFFFFFFF' } }, fill: 'FF4343D6', h: 30 },
    { text: `Dicetak: ${printed}`, font: { size: 10, color: { argb: 'FF444444' } }, h: 18 },
    { text: `Filter: ${filters.length ? filters.join('  |  ') : 'Semua data (tanpa filter)'}`, font: { size: 10, color: { argb: 'FF444444' } }, h: 18 },
    { text: `Jumlah data: ${rows.length.toLocaleString('id-ID')}`, font: { size: 10, bold: true, color: { argb: 'FF222222' } }, h: 18 },
  ];
  info.forEach((it, i) => {
    const r = i + 1;
    if (n > 1) ws.mergeCells(r, 1, r, n);
    const c = ws.getCell(r, 1);
    c.value = it.text;
    c.font = it.font;
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    if (it.fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: it.fill } };
    ws.getRow(r).height = it.h;
  });

  // ---- header tabel ----
  const headerRow = info.length + 2; // 1 baris kosong sebagai pemisah
  columns.forEach((col, j) => {
    const c = ws.getCell(headerRow, j + 1);
    c.value = col.header;
    c.font = { bold: true, size: 10, color: { argb: 'FF1A1A4D' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA9A9FF' } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = BORDERS;
  });
  ws.getRow(headerRow).height = 30;

  // ---- isi tabel ----
  const maxLen = columns.map((c) => String(c.header).length);
  rows.forEach((row, i) => {
    const r = headerRow + 1 + i;
    const fillArgb = i % 2 === 0 ? 'FFFFFFFF' : 'FFF1F1FF';
    columns.forEach((col, j) => {
      const c = ws.getCell(r, j + 1);
      let v = col.value(row);
      if (col.type === 'date') {
        v = toDate(v);
        if (v) c.numFmt = 'dd/mm/yyyy';
      } else if (col.type === 'num') {
        v = v === null || v === undefined || v === '' ? null : Number(v);
        if (v !== null) c.numFmt = Number.isInteger(v) ? '#,##0' : '#,##0.00';
      } else {
        v = v === null || v === undefined ? '' : String(v);
      }
      c.value = v;
      c.font = { size: 10 };
      const argb = col.color ? col.color(row) : null;
      if (argb) c.font = { size: 10, bold: true, color: { argb } };
      c.alignment = { vertical: 'middle', horizontal: col.align || 'center' };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
      c.border = BORDERS;
      if (i < 300) {
        const len = col.type === 'date' ? 10 : col.type === 'num' ? String(v ?? '').length + 2 : String(v ?? '').length;
        if (len > maxLen[j]) maxLen[j] = len;
      }
    });
  });

  // ---- lebar kolom, freeze, filter, cetak ----
  columns.forEach((col, j) => {
    ws.getColumn(j + 1).width = col.width || Math.min(50, Math.max(11, maxLen[j] + 3));
  });
  ws.views = [{ state: 'frozen', ySplit: headerRow, topLeftCell: `A${headerRow + 1}` }];
  ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow + Math.max(rows.length, 1), column: n } };
  ws.pageSetup = {
    paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    printTitlesRow: `${headerRow}:${headerRow}`,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
  };
  ws.headerFooter.oddFooter = '&CHalaman &P dari &N';

  // ---- unduh ----
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}