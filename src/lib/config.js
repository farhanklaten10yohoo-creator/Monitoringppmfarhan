// ====== PENGATURAN UMUM ======
// true  = setiap browser di-refresh, user harus login lagi
// false = sesi login tetap tersimpan setelah refresh
export const FORCE_LOGIN_ON_REFRESH = true;

// Login pakai username -> diubah jadi email "username@monitoring.local" untuk Supabase Auth
export const USERNAME_EMAIL_DOMAIN = 'monitoring.local';

// false = Status DL dihitung dari Deadline asli, true = pakai Revisi DL jika ada
export const USE_REVISI_FOR_STATUS = false;

// ====== MODUL & SUB MENU ======
// Order yang NAMA ORDER-nya mengandung salah satu kata ini tidak ditampilkan di Monitoring
// (dan tidak ikut terhitung di kartu). Huruf besar/kecil tidak berpengaruh. Tambah kata lain di sini.
export const EXCLUDE_NAME_KEYWORDS = ['asah pisau'];
export const MODULES = [
  {
    key: 'order', label: 'MONITORING ORDER', icon: 'monitor', ready: true,
    subs: [
      { key: 'monitoring', label: 'MONITORING', icon: 'monitor' },
      { key: 'sumda', label: 'INPUT SUMDA', icon: 'file' },
      { key: 'ppic', label: 'INPUT DATA PPIC', icon: 'flow' },
    ],
  },
  {
    key: 'spo', label: 'MONITORING SPO', icon: 'spo', ready: true,
    subs: [
      { key: 'spo-dashboard', label: 'DASHBOARD', icon: 'dash' },
      { key: 'spo-file', label: 'MONITORING FILE', icon: 'fileIn' },
      { key: 'spo-kertas', label: 'MONITORING KERTAS', icon: 'kertas' },
      { key: 'spo-bpcp', label: 'MONITORING BP & CP', icon: 'bpcp' },
    ],
  },
  {
    key: 'wip', label: 'MONITORING USIA WIP', short: 'MONITORING WIP', icon: 'wip', ready: true,
    subs: [
      { key: 'wip-dashboard', label: 'DASHBOARD', icon: 'dash' },
      { key: 'wip-bm', label: 'PEMENUHAN OPLAH', icon: 'flow' },
      { key: 'wip-urgent', label: 'PEMENUHAN OPLAH URGENT', icon: 'urgent' },
      { key: 'wip-upload', label: 'INPUT DATA WIP', icon: 'file' },
    ],
  },
  {
    key: 'titip', label: 'MONITORING BAHAN TITIP', short: 'MONITORING BT', icon: 'titip', ready: true,
    subs: [
      { key: 'bt-monitoring', label: 'MONITORING', icon: 'titip' },
      { key: 'bt-master', label: 'INPUT MASTER', icon: 'filePlus' },
      { key: 'bt-input', label: 'INPUT BARANG', icon: 'boxIn' },
    ],
  },
];

// ====== FILTER ======
export const AREA_OPTIONS = ['PW SOLO', 'SEMARANG', 'JAKARTA', 'SURABAYA', 'EKSPOR', 'ORDER LUAR', 'ORDER GRUB', 'PROYEK'];
export const FINISHING_OPTIONS = ['BUKU TULIS', 'HARDCOVER', 'MAP', 'LEAFLET', 'GENERAL'];
export const JENIS_OPTIONS = ['REGULAR', 'PROOF'];

// Urutan penting: yang paling spesifik dulu (PWSBY sebelum PWS sebelum PW)
export const AREA_RULES = [
  ['PWSBY', 'SURABAYA'],
  ['PWJ', 'JAKARTA'],
  ['PWS', 'SEMARANG'],
  ['PW', 'PW SOLO'],
  ['EKS', 'EKSPOR'],
  ['OL', 'ORDER LUAR'],
  ['OG', 'ORDER GRUB'],
  ['OC', 'ORDER GRUB'],
  ['PRO', 'PROYEK'],
  ['MUC', 'PROYEK'],
];

// ====== KOLOM TABEL MONITORING ======
export const TABLE_COLUMNS = [
  { key: 'tgl_spo', label: 'TGL. SPO', type: 'date' },
  { key: 'no_spo', label: 'NO SPO' },
  { key: 'deadline', label: 'DEADLINE', type: 'date' },
  { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 180 },
  { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 280 },
  { key: 'oplah', label: 'OPLAH', type: 'num' },
  { key: 'deadline_revisi', label: 'REVISI DL', type: 'date' },
  { key: 'barang_jadi', label: 'BARANG JADI', type: 'num' },
  { key: 'kirim', label: 'KIRIM', type: 'num' },
  { key: 'kl_kirim', label: 'KL KIRIM', type: 'num' },
  { key: 'kl_oplah', label: 'KL OPLAH', type: 'num' },
  { key: 'status_dl', label: 'STATUS DL', type: 'status' },
  { key: 'progress', label: 'PROGRESS', align: 'left', truncate: 220 },
  { key: 'keterangan', label: 'KETERANGAN', type: 'ket' },
];

// ====== PEMETAAN HEADER EXCEL -> KOLOM DATABASE ======
// Huruf besar/kecil, spasi, titik, garis miring diabaikan ("K/L Kirim" = "KL Kirim").
// type: text | num | date | pesanan (khusus "Jumlah Pesanan", lihat src/lib/excel.js)
// keys: kolom kunci unik baris (dipakai untuk upsert)
export const COLUMN_ALIASES = {
  sumda: {
    required: ['no_spo'],
    keys: ['no_spo', 'no_sp'],
    fields: {
      no_spo: { type: 'text', names: ['No SPO', 'Nomor SPO'] },
      no_sp: { type: 'text', names: ['No SP', 'Nomor SP'] },
      tgl_spo: { type: 'date', names: ['Tgl. SPO', 'Tgl SPO', 'Tanggal SPO'] },
      deadline: { type: 'date', names: ['Tgl. Selesai', 'Tgl Selesai', 'Tanggal Selesai'] },
      pemesan: { type: 'text', names: ['Pemesan'] },
      nama_order: { type: 'text', names: ['Nama Order'] },
      oplah: { type: 'pesanan', names: ['Jumlah Pesanan', 'Jml Pesanan'] },
      barang_jadi: { type: 'num', names: ['Barang Jadi'] },
      kirim: { type: 'num', names: ['Kirim'] },
      kl_kirim: { type: 'num', names: ['K/L Kirim'] },
      kl_oplah: { type: 'num', names: ['K/L Oplah'] },
      sisa_stok: { type: 'num', names: ['Sisa Stok'] },
    },
  },
  ppic: {
    required: ['no_spo', 'deadline_revisi'],
    keys: ['no_spo', 'no_memo'],
    fields: {
      no_spo: { type: 'text', names: ['No SPO', 'Nomor SPO'] },
      nama_order: { type: 'text', names: ['Nama Order'] },
      oplah: { type: 'num', names: ['Oplah'] },
      deadline: { type: 'date', names: ['Deadline'] },
      deadline_revisi: { type: 'date', names: ['Deadline Revisi', 'DL Revisi'] },
      tiring_keterlambatan: { type: 'num', names: ['Tiring Keterlambatan', 'Tiering Keterlambatan'] },
      tanggal_memo: { type: 'date', names: ['Tanggal Pembuatan Memo', 'Tgl Pembuatan Memo'] },
      keterangan: { type: 'text', names: ['Keterangan'] },
      no_memo: { type: 'text', names: ['No Memo'] },
    },
  },
};
