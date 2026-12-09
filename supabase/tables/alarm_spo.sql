-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.alarm_spo (
  id bigint generated always as identity,
  no_spo text not null,
  h_minus integer not null default 3,
  catatan text,
  selesai boolean not null default false,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  notified_on date,
  remind_from date,
  constraint alarm_spo_pkey PRIMARY KEY (id),
  constraint alarm_spo_no_spo_key UNIQUE (no_spo),
  constraint alarm_spo_h_minus_check CHECK (((h_minus >= 0) AND (h_minus <= 365)))
);

-- keamanan
alter table public.alarm_spo enable row level security;
drop policy if exists "auth_all_alarm" on public.alarm_spo;
create policy "auth_all_alarm" on public.alarm_spo for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.alarm_spo to authenticated;
