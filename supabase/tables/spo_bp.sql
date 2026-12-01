-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_bp (
  id uuid not null default gen_random_uuid(),
  no_spo text not null,
  nama text not null,
  status text not null default 'belum'::text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint spo_bp_pkey PRIMARY KEY (id),
  constraint spo_bp_status_check CHECK ((status = ANY (ARRAY['belum'::text, 'diusulkan'::text])))
);

create unique index if not exists uq_spo_bp ON public.spo_bp USING btree (no_spo, upper(nama));

-- keamanan
alter table public.spo_bp enable row level security;
drop policy if exists "spo_all_bp" on public.spo_bp;
create policy "spo_all_bp" on public.spo_bp for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_bp to authenticated;
