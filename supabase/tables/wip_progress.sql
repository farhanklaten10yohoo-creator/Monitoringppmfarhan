-- Tabel progres manual & tindak lanjut Modul Monitoring Usia WIP.
-- Dipisah dari wip_rows agar editan di Web tidak hilang saat upload tarikan harian.
-- Aman dijalankan berulang (if not exists / drop policy if exists).

create table if not exists public.wip_progress (
  no_subrpo text not null,
  kategori_progres text,
  mesin_cetak_bm text,
  target_selesai date,
  target_ket text,
  detail_progres text,
  status_bm text,                 -- usang (diganti pic), dibiarkan agar data lama tidak hilang
  status_cover text,
  status_shbd text,
  status_isi text,
  catatan text,
  pengajuan_close boolean not null default false,
  updated_at timestamp with time zone not null default now(),
  constraint wip_progress_pkey PRIMARY KEY (no_subrpo)
);

alter table public.wip_progress add column if not exists pic text;
alter table public.wip_progress add column if not exists bm_diusulkan boolean not null default false;
alter table public.wip_progress add column if not exists urgent boolean not null default false;

-- keamanan
alter table public.wip_progress enable row level security;
drop policy if exists "wip_all_progress" on public.wip_progress;
create policy "wip_all_progress" on public.wip_progress for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.wip_progress to authenticated;
