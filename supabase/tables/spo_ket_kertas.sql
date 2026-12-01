-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_ket_kertas (
  no_spo text not null,
  pekerjaan text not null,
  kode_bahan text not null,
  catatan text not null,
  updated_at timestamp with time zone not null default now(),
  constraint spo_ket_kertas_pkey PRIMARY KEY (no_spo, pekerjaan, kode_bahan)
);

-- keamanan
alter table public.spo_ket_kertas enable row level security;
drop policy if exists "spo_all_ket_kertas" on public.spo_ket_kertas;
create policy "spo_all_ket_kertas" on public.spo_ket_kertas for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_ket_kertas to authenticated;
