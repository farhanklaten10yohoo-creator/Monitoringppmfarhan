-- USANG: sudah tidak sama dengan database asli (mis. kolom no_sp/no_memo). Pakai tables/, functions/, views/ (lihat README.md).

-- Jalankan di Supabase > SQL Editor

create table if not exists sumda_rows (
  no_spo      text primary key,
  tgl_spo     date,
  deadline    date,
  pemesan     text,
  nama_order  text,
  oplah       numeric,
  barang_jadi numeric,
  kirim       numeric,
  kl_kirim    text,
  kl_oplah    text,
  updated_at  timestamptz default now()
);

create table if not exists ppic_rows (
  no_spo          text primary key,
  deadline_revisi date,
  updated_at      timestamptz default now()
);

create table if not exists progress_orders (
  no_spo     text primary key,
  progress   text not null,
  keterangan text check (keterangan in ('H','B')),
  updated_at timestamptz default now()
);

create table if not exists upload_log (
  source     text primary key,          -- 'sumda' | 'ppic'
  updated_at timestamptz default now()
);

alter table sumda_rows      enable row level security;
alter table ppic_rows       enable row level security;
alter table progress_orders enable row level security;
alter table upload_log      enable row level security;

create policy "auth_all_sumda"    on sumda_rows      for all to authenticated using (true) with check (true);
create policy "auth_all_ppic"     on ppic_rows       for all to authenticated using (true) with check (true);
create policy "auth_all_progress" on progress_orders for all to authenticated using (true) with check (true);
create policy "auth_all_log"      on upload_log      for all to authenticated using (true) with check (true);
