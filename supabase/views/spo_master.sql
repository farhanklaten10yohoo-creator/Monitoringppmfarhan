-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_master as
 SELECT DISTINCT ON (no_spo) no_spo,
    tgl_spo,
    nama_pemesan,
    nama_order,
    oplah,
    deadline
   FROM spo_data
  ORDER BY no_spo, tgl_spo DESC NULLS LAST, no_sp DESC;
