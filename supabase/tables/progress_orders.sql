-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.progress_orders (
  no_spo text not null,
  progress text,
  keterangan text,
  updated_at timestamp with time zone not null default now(),
  constraint progress_orders_pkey PRIMARY KEY (no_spo),
  constraint progress_orders_keterangan_check CHECK ((keterangan = ANY (ARRAY['H'::text, 'B'::text])))
);

-- keamanan
alter table public.progress_orders enable row level security;
drop policy if exists "auth_all_progress" on public.progress_orders;
create policy "auth_all_progress" on public.progress_orders for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.progress_orders to authenticated;
