# Folder supabase

Semua SQL database aplikasi, supaya tersimpan di repo dan bisa membangun database dari nol.

| Lokasi | Isi |
|---|---|
| `tables/*.sql` | Satu file per tabel (19): kolom, kunci, default, index, RLS, policy, dan grant. Dibuat dari ekspor metadata database asli + modul WIP |
| `functions/*.sql` | Satu file per fungsi (4) |
| `views/*.sql` | Satu file per view (9, termasuk `wip_monitoring.sql`) |
| `wip.sql` | Modul Monitoring Usia WIP: `wip_rows`, `wip_progress`, dan view `wip_monitoring` dalam satu file siap jalankan |
| `alarm.sql` | Alarm SPO: tabel + izin untuk server pengirim Telegram (`service_role`). Aman dijalankan berulang |
| `STRUKTUR_TABEL.md` | Daftar kolom tabel dan view (referensi cepat) |
| `schema.sql`, `bt.sql` | **Usang**, sudah digantikan folder di atas |

## Urutan menjalankan (database kosong)
1. `tables/`: jalankan **`bt_kategori`, `bt_master`, `bt_barang_masuk` lebih dulu** (saling terhubung lewat foreign key), lalu tabel lainnya (urutan bebas).
2. `functions/*.sql`
3. `views/`, urut: `monitoring_orders`, `bt_monitoring`, `spo_master`, `spo_stock_parsed`, `spo_file_lines`, `spo_kertas`, `spo_bpcp`, `spo_dashboard`.
4. `alarm.sql` (izin `service_role` untuk server Telegram).

Semua file aman dijalankan berulang kali.

## Sudah diuji
Seluruh urutan di atas dijalankan di PostgreSQL 16 kosong (dengan peran dan skema `auth` tiruan Supabase) dua kali tanpa error, lalu dicoba dengan data contoh: kode BT, rekap BT, Monitoring Order dengan beberapa SP, status kertas (aman, stock roll aman, kurang), dashboard SPO, penggantian stock, dan RLS (anon ditolak, authenticated boleh).
Belum diuji di Supabase sungguhan, jadi ada beberapa hal yang tidak ikut terekspor dan mungkin berbeda tipis: presisi `numeric` (ditulis tanpa presisi, sama seperti SQL lama), dan hak akses tambahan bawaan Supabase (TRUNCATE, REFERENCES, TRIGGER) yang memang tidak dipakai aplikasi.

## Catatan
- `create or replace view` tidak bisa menghapus atau mengganti nama kolom view. Untuk perubahan seperti itu, `drop view ... cascade` lalu buat ulang view dan view yang bergantung padanya.
- Kalau setelah membuat ulang view muncul "permission denied": `grant select on public.<nama_view> to authenticated;`
- Memperbarui snapshot: ekspor ulang metadata dan definisi, lalu salin ke file yang sesuai.
- Aplikasi menghitung area sales, finishing, jenis order, dan status DL sendiri di `src/lib/utils.js` dan `config.js`. Kolom kembarannya di view `monitoring_orders` tidak dipakai aplikasi.
