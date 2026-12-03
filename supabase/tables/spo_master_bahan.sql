-- Snapshot tabel master kode bahan (Monitoring Kertas).
-- Untuk instalasi lengkap beserta view spo_stock_parsed & spo_kertas, jalankan supabase/spo_master_bahan.sql.

create table if not exists public.spo_master_bahan (
  kode_bahan  text not null,
  nama_bahan  text not null,
  jenis_bahan text,
  ukuran      text,
  satuan      text,
  updated_at  timestamp with time zone not null default now(),
  constraint spo_master_bahan_pkey primary key (kode_bahan)
);
