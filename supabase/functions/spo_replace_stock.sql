-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa fungsi ini.

CREATE OR REPLACE FUNCTION public.spo_replace_stock(p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare n int;
begin
  delete from spo_stock where true;
  insert into spo_stock (kode_bahan, nama_bahan, satuan, tata_letak, aktual, selisih, bayangan, beban_spo, beban_opb)
  select kode_bahan, nama_bahan, satuan, tata_letak, aktual, selisih, bayangan, beban_spo, beban_opb
  from jsonb_to_recordset(p_rows) as x(
    kode_bahan text, nama_bahan text, satuan text, tata_letak numeric, aktual numeric,
    selisih numeric, bayangan numeric, beban_spo numeric, beban_opb numeric);
  get diagnostics n = row_count;
  return n;
end $function$;
