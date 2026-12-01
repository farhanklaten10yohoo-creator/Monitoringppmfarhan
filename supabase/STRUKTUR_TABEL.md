# Struktur tabel dan view (snapshot)

Diekspor dari Supabase pada 1 Des 2026 lewat `information_schema.columns`. **Ini hanya daftar kolom untuk referensi, bukan SQL yang bisa dijalankan**:
kunci utama, unique, default, dan indeks tidak ikut terekspor. Sumber kebenaran tetap database-nya; ulangi ekspor kalau struktur berubah.

Definisi view ada di folder `views/`, fungsi di `functions/`.


## Tabel

### alarm_spo

| kolom | tipe | wajib diisi |
|---|---|---|
| id | bigint | ya |
| no_spo | text | ya |
| h_minus | integer | ya |
| catatan | text | tidak |
| selesai | boolean | ya |
| created_at | timestamp with time zone | ya |
| updated_at | timestamp with time zone | ya |
| notified_on | date | tidak |

### bt_barang_masuk

| kolom | tipe | wajib diisi |
|---|---|---|
| id | uuid | ya |
| tanggal | date | ya |
| no_inputan | text | ya |
| no_spo | text | ya |
| kode_barang | text | ya |
| jumlah | numeric | ya |
| nama_order | text | tidak |
| pemesan | text | tidak |
| created_by | uuid | tidak |
| created_at | timestamp with time zone | ya |

### bt_kategori

| kolom | tipe | wajib diisi |
|---|---|---|
| id | uuid | ya |
| urutan | integer | ya |
| kode | text | ya |
| nama | text | ya |
| created_at | timestamp with time zone | ya |

### bt_master

| kolom | tipe | wajib diisi |
|---|---|---|
| id | uuid | ya |
| kategori_id | uuid | ya |
| seq | integer | ya |
| kode_barang | text | ya |
| nama_barang | text | ya |
| satuan | text | ya |
| ukuran | text | tidak |
| created_at | timestamp with time zone | ya |

### catatan

| kolom | tipe | wajib diisi |
|---|---|---|
| id | uuid | ya |
| user_id | uuid | ya |
| no_spo | text | tidak |
| isi | text | ya |
| selesai | boolean | ya |
| created_at | timestamp with time zone | ya |
| updated_at | timestamp with time zone | ya |
| modul | text | ya |

### ppic_rows

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| no_memo | text | ya |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |
| deadline_revisi | date | tidak |
| tiring_keterlambatan | numeric | tidak |
| tanggal_memo | date | tidak |
| keterangan | text | tidak |
| updated_at | timestamp with time zone | ya |

### progress_orders

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| progress | text | tidak |
| keterangan | text | tidak |
| updated_at | timestamp with time zone | ya |

### spo_bp

| kolom | tipe | wajib diisi |
|---|---|---|
| id | uuid | ya |
| no_spo | text | ya |
| nama | text | ya |
| status | text | ya |
| created_at | timestamp with time zone | ya |
| updated_at | timestamp with time zone | ya |

### spo_bp_meta

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| tidak_butuh | boolean | ya |
| updated_at | timestamp with time zone | ya |

### spo_cp

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| catatan | text | ya |
| updated_at | timestamp with time zone | ya |

### spo_data

| kolom | tipe | wajib diisi |
|---|---|---|
| no_sp | text | ya |
| no_spo | text | ya |
| no_subspo | text | ya |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| oplah | numeric | tidak |
| ukuran_jadi | text | tidak |
| nama_order | text | tidak |
| deadline | date | tidak |
| status_order | text | tidak |
| jenis_pekerjaan | text | tidak |
| jumlah_hal | numeric | tidak |
| asal_kertas | text | tidak |
| kode_bahan | text | ya |
| nama_bahan | text | tidak |
| kebutuhan | numeric | tidak |
| ukuran_potong | text | tidak |
| mesin | text | tidak |
| jumlah_plat | numeric | tidak |
| jenis_cetak | text | tidak |
| jumlah_mata | numeric | tidak |
| updated_at | timestamp with time zone | ya |

### spo_file

| kolom | tipe | wajib diisi |
|---|---|---|
| no_subrpo | text | ya |
| pekerjaan | text | ya |
| no_spo | text | ya |
| tgl_artwork | date | tidak |
| tgl_selesai2 | date | tidak |
| tgl_materi | date | tidak |
| nama | text | tidak |
| nama_order | text | tidak |
| g_order | text | tidak |
| jml_hari | numeric | tidak |
| status_order | text | tidak |
| jns_order | text | tidak |
| halaman | numeric | tidak |
| no_fpms | text | tidak |
| status_akhir | text | tidak |
| nik_status_akhir | text | tidak |
| nama_lengkap | text | tidak |
| name | text | tidak |
| tgl_status_akhir | date | tidak |
| updated_at | timestamp with time zone | ya |

### spo_ket_file

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| pekerjaan | text | ya |
| catatan | text | ya |
| updated_at | timestamp with time zone | ya |

### spo_ket_kertas

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| pekerjaan | text | ya |
| kode_bahan | text | ya |
| catatan | text | ya |
| updated_at | timestamp with time zone | ya |

### spo_stock

| kolom | tipe | wajib diisi |
|---|---|---|
| kode_bahan | text | ya |
| nama_bahan | text | tidak |
| satuan | text | tidak |
| tata_letak | numeric | tidak |
| aktual | numeric | tidak |
| selisih | numeric | tidak |
| bayangan | numeric | tidak |
| beban_spo | numeric | tidak |
| beban_opb | numeric | tidak |

### sumda_rows

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | ya |
| no_sp | text | ya |
| tgl_spo | date | tidak |
| deadline | date | tidak |
| pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| jumlah_pesanan_raw | text | tidak |
| barang_jadi | numeric | tidak |
| kirim | numeric | tidak |
| kl_kirim | numeric | tidak |
| kl_oplah | numeric | tidak |
| sisa_stok | numeric | tidak |
| updated_at | timestamp with time zone | ya |

### upload_log

| kolom | tipe | wajib diisi |
|---|---|---|
| source | text | ya |
| updated_at | timestamp with time zone | ya |


## View

### bt_monitoring

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| kode_barang | text | tidak |
| nama_barang | text | tidak |
| jumlah_kedatangan | numeric | tidak |
| digunakan | numeric | tidak |
| kekurangan | numeric | tidak |
| sisa_barang | numeric | tidak |
| jenis_barang | text | tidak |
| satuan | text | tidak |

### monitoring_orders

| kolom | tipe | wajib diisi |
|---|---|---|
| tgl_spo | date | tidak |
| no_spo | text | tidak |
| deadline | date | tidak |
| pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline_revisi | date | tidak |
| barang_jadi | numeric | tidak |
| kirim | numeric | tidak |
| kl_kirim | numeric | tidak |
| kl_oplah | numeric | tidak |
| status_dl | text | tidak |
| progress | text | tidak |
| keterangan | text | tidak |
| sisa_stok | numeric | tidak |
| jumlah_sp | bigint | tidak |
| selisih_hari | integer | tidak |
| area_sales | text | tidak |
| jenis_finishing | text | tidak |
| jenis_order | text | tidak |

### spo_bpcp

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |
| bp_total | bigint | tidak |
| bp_diusulkan | bigint | tidak |
| bp_tidak_butuh | boolean | tidak |
| critical_point | text | tidak |

### spo_dashboard

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |
| status_file | text | tidak |
| status_kertas | text | tidak |
| status_bp | text | tidak |
| critical_point | text | tidak |
| status_total | text | tidak |

### spo_file_lines

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |
| pekerjaan | text | tidak |
| jenis_order | text | tidak |
| batas_materi | date | tidak |
| status_file | text | tidak |
| pic | text | tidak |
| keterangan | text | tidak |

### spo_kertas

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |
| pekerjaan | text | tidak |
| kode_bahan | text | tidak |
| nama_kertas | text | tidak |
| satuan | text | tidak |
| kebutuhan | numeric | tidak |
| stock | numeric | tidak |
| bayangan | numeric | tidak |
| status_kertas | text | tidak |
| keterangan | text | tidak |

### spo_master

| kolom | tipe | wajib diisi |
|---|---|---|
| no_spo | text | tidak |
| tgl_spo | date | tidak |
| nama_pemesan | text | tidak |
| nama_order | text | tidak |
| oplah | numeric | tidak |
| deadline | date | tidak |

### spo_stock_parsed

| kolom | tipe | wajib diisi |
|---|---|---|
| kode_bahan | text | tidak |
| nama_bahan | text | tidak |
| satuan | text | tidak |
| aktual | numeric | tidak |
| bayangan | numeric | tidak |
| is_roll | boolean | tidak |
| jenis | text | tidak |
| gsm | numeric | tidak |
| dim1 | numeric | tidak |
| dim2 | numeric | tidak |
| last_num | numeric | tidak |
