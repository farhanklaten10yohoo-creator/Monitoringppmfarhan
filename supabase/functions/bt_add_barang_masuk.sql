-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa fungsi ini.

CREATE OR REPLACE FUNCTION public.bt_add_barang_masuk(p_no_spo text, p_kode_barang text, p_jumlah numeric, p_nama_order text, p_pemesan text)
 RETURNS bt_barang_masuk
 LANGUAGE plpgsql
AS $function$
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
end $function$;
