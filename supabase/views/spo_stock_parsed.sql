-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_stock_parsed as
 SELECT kode_bahan,
    nama_bahan,
    satuan,
    aktual,
    bayangan,
    (nama_bahan ~* '\mroll\M'::text) AS is_roll,
    lower(btrim(regexp_replace(regexp_replace(nama_bahan, '\s+\d+([.,]\d+)?\s*gr\M.*$'::text, ''::text, 'i'::text), '\s+roll\M'::text, ''::text, 'i'::text))) AS jenis,
    (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*gr\M'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS gsm,
    (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)\s*$'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS dim1,
    (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)\s*$'::text, 'i'::text))[2], ','::text, '.'::text), ''::text))::numeric AS dim2,
    (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*$'::text))[1], ','::text, '.'::text), ''::text))::numeric AS last_num
   FROM spo_stock s;
