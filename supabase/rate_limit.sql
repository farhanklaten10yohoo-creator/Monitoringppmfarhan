-- ===== RATE LIMITING BERBASIS SUPABASE =====
-- Jalankan di Supabase > SQL Editor. Aman dijalankan berulang kali.
--
-- Tabel ini menyimpan penghitung sementara per jendela waktu (fixed window)
-- untuk membatasi percobaan login, pengiriman alarm Telegram/WA, dan akses cron.
-- Hanya bisa diakses oleh server (role service_role) — browser tidak bisa membaca atau mengubahnya.

create table if not exists public.api_rate_limits (
  k          text        primary key,
  hits       integer     not null default 1,
  window_end timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_api_rate_limits_window_end
  on public.api_rate_limits (window_end);

-- Kunci akses tabel lewat RLS tanpa policy untuk anon/authenticated (hanya service_role yang bypass RLS)
alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from public, anon, authenticated;
grant all on table public.api_rate_limits to service_role;

-- Cek dan naikkan hitungan rate limit secara atomik dalam 1 query
create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_sec integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after integer,
  hits integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_hits integer;
  v_end timestamptz;
begin
  -- Bersihkan baris kedaluwarsa secara berkala (~2% panggilan) agar tabel tidak menumpuk
  if random() < 0.02 then
    delete from public.api_rate_limits where window_end < v_now - interval '1 day';
  end if;

  insert into public.api_rate_limits as rl (k, hits, window_end, updated_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_sec), v_now)
  on conflict (k) do update
    set hits = case when rl.window_end <= v_now then 1 else rl.hits + 1 end,
        window_end = case when rl.window_end <= v_now then v_now + make_interval(secs => p_window_sec) else rl.window_end end,
        updated_at = v_now
  returning rl.hits, rl.window_end into v_hits, v_end;

  return query select
    (v_hits <= p_limit) as allowed,
    greatest(0, p_limit - v_hits) as remaining,
    greatest(1, ceil(extract(epoch from (v_end - v_now)))::integer) as retry_after,
    v_hits as hits;
end;
$$;

-- Reset hitungan untuk satu key (mis. saat login berhasil)
create or replace function public.reset_rate_limit(p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.api_rate_limits where k = p_key;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

revoke all on function public.reset_rate_limit(text) from public, anon, authenticated;
grant execute on function public.reset_rate_limit(text) to service_role;

notify pgrst, 'reload schema';
