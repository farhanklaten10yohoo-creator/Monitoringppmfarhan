-- USANG: digantikan oleh tables/bt_*.sql, functions/bt_*.sql, dan views/bt_monitoring.sql (snapshot dari database asli).

-- =====================================================================
--  MODUL MONITORING BAHAN TITIP (BT)  -  jalankan di Supabase > SQL Editor
--  Prasyarat: schema.sql (view monitoring_orders) sudah dijalankan.
-- =====================================================================

-- 1. KATEGORI BARANG  (kode kategori: 120-<urutan 2 digit>, mis. 120-01)
create table if not exists bt_kategori (
  id         uuid primary key default gen_random_uuid(),
  urutan     int  not null unique,
  kode       text not null unique,
  nama       text not null unique,
  created_at timestamptz not null default now()
);

-- 2. MASTER BARANG  (kode barang: 120-<urutan kategori>-<bulan generate>-<urutan master 4 digit>)
--    urutan master = nomor urut barang di dalam kategorinya (lanjut terus walau bulan berganti)
create table if not exists bt_master (
  id          uuid primary key default gen_random_uuid(),
  kategori_id uuid not null references bt_kategori(id),
  seq         int  not null,
  kode_barang text not null unique,
  nama_barang text not null,
  satuan      text not null,
  ukuran      text,
  created_at  timestamptz not null default now(),
  unique (kategori_id, seq)
);

-- 3. BARANG MASUK (hasil input barang kedatangan)
create table if not exists bt_barang_masuk (
  id          uuid primary key default gen_random_uuid(),
  tanggal     date not null default ((now() at time zone 'Asia/Jakarta')::date),
  no_inputan  text not null unique,                  -- 0001/BT/1126
  no_spo      text not null,
  kode_barang text not null references bt_master(kode_barang),
  jumlah      numeric not null check (jumlah > 0),
  nama_order  text,                                  -- salinan dari Monitoring Order saat diinput
  pemesan     text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists idx_btm_spo on bt_barang_masuk (no_spo);
create index if not exists idx_btm_kode on bt_barang_masuk (kode_barang);

-- ---------------------------------------------------------------------
-- FUNGSI GENERATE KODE (dijalankan di server supaya nomor tidak bentrok)
-- ---------------------------------------------------------------------
create or replace function bt_add_kategori(p_nama text)
returns bt_kategori language plpgsql as $$
declare v_urut int; r bt_kategori;
begin
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama kategori wajib diisi'; end if;
  perform pg_advisory_xact_lock(7101);
  select coalesce(max(urutan), 0) + 1 into v_urut from bt_kategori;
  insert into bt_kategori (urutan, kode, nama)
  values (v_urut, '120-' || lpad(v_urut::text, 2, '0'), upper(trim(p_nama)))
  returning * into r;
  return r;
end $$;

create or replace function bt_add_master(p_kategori_id uuid, p_nama text, p_satuan text, p_ukuran text)
returns bt_master language plpgsql as $$
declare k bt_kategori; v_seq int; r bt_master;
begin
  select * into k from bt_kategori where id = p_kategori_id;
  if not found then raise exception 'Kategori tidak ditemukan'; end if;
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama barang wajib diisi'; end if;
  if coalesce(trim(p_satuan), '') = '' then raise exception 'Satuan wajib dipilih'; end if;
  perform pg_advisory_xact_lock(7102);
  select coalesce(max(seq), 0) + 1 into v_seq from bt_master where kategori_id = p_kategori_id;
  insert into bt_master (kategori_id, seq, kode_barang, nama_barang, satuan, ukuran)
  values (
    p_kategori_id, v_seq,
    '120-' || lpad(k.urutan::text, 2, '0') || '-' || to_char(now() at time zone 'Asia/Jakarta', 'MM') || '-' || lpad(v_seq::text, 4, '0'),
    upper(trim(p_nama)), upper(trim(p_satuan)), nullif(trim(coalesce(p_ukuran, '')), '')
  ) returning * into r;
  return r;
end $$;

create or replace function bt_add_barang_masuk(p_no_spo text, p_kode_barang text, p_jumlah numeric, p_nama_order text, p_pemesan text)
returns bt_barang_masuk language plpgsql as $$
declare v_tgl date := (now() at time zone 'Asia/Jakarta')::date; v_suffix text; v_seq int; r bt_barang_masuk;
begin
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Jumlah harus lebih dari 0'; end if;
  v_suffix := '/BT/' || to_char(v_tgl, 'MMYY');
  perform pg_advisory_xact_lock(7103);
  select coalesce(max(substring(no_inputan from '^(\d+)/')::int), 0) + 1
    into v_seq from bt_barang_masuk where no_inputan like '%' || v_suffix;
  insert into bt_barang_masuk (tanggal, no_inputan, no_spo, kode_barang, jumlah, nama_order, pemesan)
  values (v_tgl, lpad(v_seq::text, 4, '0') || v_suffix, trim(p_no_spo), p_kode_barang, p_jumlah, p_nama_order, p_pemesan)
  returning * into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- VIEW REKAP SUB MONITORING  (1 baris = 1 SPO + 1 kode barang)
--   jumlah_kedatangan = total semua kedatangan SPO & kode barang tsb
--   digunakan         = barang_jadi SPO tsb di Monitoring Order
--   kekurangan        = oplah - jumlah_kedatangan
--   sisa_barang       = jumlah_kedatangan - digunakan
--   jenis_barang      = nama kategori dari master berdasarkan kode barang
-- ---------------------------------------------------------------------
create or replace view bt_monitoring
with (security_invoker = true) as
select
  m.no_spo,
  coalesce(o.pemesan, max(m.pemesan))       as pemesan,
  coalesce(o.nama_order, max(m.nama_order)) as nama_order,
  o.oplah,
  m.kode_barang,
  ms.nama_barang,
  sum(m.jumlah)                             as jumlah_kedatangan,
  coalesce(o.barang_jadi, 0)                as digunakan,
  o.oplah - sum(m.jumlah)                   as kekurangan,
  sum(m.jumlah) - coalesce(o.barang_jadi, 0) as sisa_barang,
  k.nama                                    as jenis_barang,
  ms.satuan
from bt_barang_masuk m
join bt_master   ms on ms.kode_barang = m.kode_barang
join bt_kategori k  on k.id = ms.kategori_id
left join monitoring_orders o on o.no_spo = m.no_spo
group by m.no_spo, o.pemesan, o.nama_order, o.oplah, o.barang_jadi,
         m.kode_barang, ms.nama_barang, ms.satuan, k.nama;

-- ---------------------------------------------------------------------
-- KEAMANAN: RLS + GRANT (jangan lupa GRANT, tanpa itu muncul "permission denied")
-- ---------------------------------------------------------------------
alter table bt_kategori     enable row level security;
alter table bt_master       enable row level security;
alter table bt_barang_masuk enable row level security;

drop policy if exists bt_all_kategori on bt_kategori;
drop policy if exists bt_all_master   on bt_master;
drop policy if exists bt_all_masuk    on bt_barang_masuk;
create policy bt_all_kategori on bt_kategori     for all to authenticated using (true) with check (true);
create policy bt_all_master   on bt_master       for all to authenticated using (true) with check (true);
create policy bt_all_masuk    on bt_barang_masuk for all to authenticated using (true) with check (true);

grant select, insert, update, delete on bt_kategori, bt_master, bt_barang_masuk to authenticated;
grant select on bt_monitoring to authenticated;
grant execute on function bt_add_kategori(text) to authenticated;
grant execute on function bt_add_master(uuid, text, text, text) to authenticated;
grant execute on function bt_add_barang_masuk(text, text, numeric, text, text) to authenticated;

notify pgrst, 'reload schema';
