-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.catatan (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  no_spo text,
  isi text not null,
  selesai boolean not null default false,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  modul text not null default 'order'::text,
  constraint catatan_pkey PRIMARY KEY (id),
  constraint catatan_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

create index if not exists idx_catatan_modul ON public.catatan USING btree (user_id, modul, selesai, created_at DESC);

create index if not exists idx_catatan_user ON public.catatan USING btree (user_id, selesai, created_at DESC);

-- keamanan
alter table public.catatan enable row level security;
drop policy if exists "catatan_own" on public.catatan;
create policy "catatan_own" on public.catatan for all to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));

grant select, insert, update, delete on table public.catatan to authenticated;
