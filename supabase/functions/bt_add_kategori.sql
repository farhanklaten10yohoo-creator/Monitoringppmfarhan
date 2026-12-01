-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa fungsi ini.

CREATE OR REPLACE FUNCTION public.bt_add_kategori(p_nama text)
 RETURNS bt_kategori
 LANGUAGE plpgsql
AS $function$
declare v_urut int; r bt_kategori;
begin
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama kategori wajib diisi'; end if;
  perform pg_advisory_xact_lock(7101);
  select coalesce(max(urutan), 0) + 1 into v_urut from bt_kategori;
  insert into bt_kategori (urutan, kode, nama)
  values (v_urut, '120-' || lpad(v_urut::text, 2, '0'), upper(trim(p_nama)))
  returning * into r;
  return r;
end $function$;
