-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa fungsi ini.

CREATE OR REPLACE FUNCTION public.bt_add_master(p_kategori_id uuid, p_nama text, p_satuan text, p_ukuran text)
 RETURNS bt_master
 LANGUAGE plpgsql
AS $function$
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
end $function$;
