-- ===== ALARM SPO URGENT =====
-- Jalankan di Supabase > SQL Editor. Aman dijalankan berulang kali.
-- Satu SPO hanya punya satu alarm (no_spo unik). h_minus = peringatan muncul mulai H-berapa sebelum deadline.

create table if not exists public.alarm_spo (
  id          bigint generated always as identity primary key,
  no_spo      text        not null unique,
  h_minus     int         not null default 3 check (h_minus between 0 and 365),
  catatan     text,
  selesai     boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- penanda: kapan pengingat Telegram/WA terakhir dikirim (supaya tidak terkirim dobel di hari yang sama)
alter table public.alarm_spo add column if not exists notified_on date;

-- jadwal bebas: tanggal mulai aktifnya pengingat (tidak harus terikat pada deadline SPO)
alter table public.alarm_spo add column if not exists remind_from date;

-- izin akses tabel untuk user yang sudah login (tanpa ini muncul "permission denied for table alarm_spo")
grant select, insert, update, delete on table public.alarm_spo to authenticated;

-- izin untuk server (pengirim Telegram terjadwal memakai peran service_role)
grant all on table public.alarm_spo to service_role;
grant select on public.monitoring_orders, public.sumda_rows, public.ppic_rows, public.progress_orders to service_role;

-- aturan baris (RLS): semua user yang login boleh melihat dan mengubah
alter table public.alarm_spo enable row level security;

drop policy if exists "auth_all_alarm" on public.alarm_spo;
create policy "auth_all_alarm" on public.alarm_spo for all to authenticated using (true) with check (true);

-- muat ulang skema API supaya perubahan langsung terbaca
notify pgrst, 'reload schema';
