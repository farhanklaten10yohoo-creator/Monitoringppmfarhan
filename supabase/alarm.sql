-- ===== ALARM SPO URGENT =====
-- Jalankan sekali di Supabase > SQL Editor.
-- Satu SPO hanya punya satu alarm (no_spo unik). h_minus = peringatan muncul mulai H-berapa sebelum deadline.

create table if not exists alarm_spo (
  id          bigint generated always as identity primary key,
  no_spo      text        not null unique,
  h_minus     int         not null default 3 check (h_minus between 0 and 365),
  catatan     text,
  selesai     boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table alarm_spo enable row level security;

drop policy if exists "auth_all_alarm" on alarm_spo;
create policy "auth_all_alarm" on alarm_spo for all to authenticated using (true) with check (true);
