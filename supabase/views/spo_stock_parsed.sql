-- View parsing nama kertas (menggabungkan spo_stock dengan fallback nama dari spo_stock_manual & spo_master_bahan).
-- Jalankan supabase/spo_master_bahan.sql di Supabase > SQL Editor untuk memperbarui view ini.

create or replace view public.spo_stock_parsed as
WITH combined AS (
  SELECT
    btrim(s.kode_bahan) AS kode_bahan,
    COALESCE(NULLIF(btrim(s.nama_bahan), ''::text), NULLIF(btrim(man.nama_bahan), ''::text), NULLIF(btrim(mb.nama_bahan), ''::text)) AS nama_bahan,
    COALESCE(NULLIF(btrim(s.satuan), ''::text), NULLIF(btrim(mb.satuan), ''::text)) AS satuan,
    s.aktual,
    s.bayangan
  FROM public.spo_stock s
  LEFT JOIN public.spo_stock_manual man ON btrim(man.kode_bahan) = btrim(s.kode_bahan)
  LEFT JOIN public.spo_master_bahan mb ON btrim(mb.kode_bahan) = btrim(s.kode_bahan)
  UNION ALL
  SELECT
    btrim(man.kode_bahan) AS kode_bahan,
    btrim(man.nama_bahan) AS nama_bahan,
    NULLIF(btrim(mb.satuan), ''::text) AS satuan,
    NULL::numeric AS aktual,
    NULL::numeric AS bayangan
  FROM public.spo_stock_manual man
  LEFT JOIN public.spo_master_bahan mb ON btrim(mb.kode_bahan) = btrim(man.kode_bahan)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spo_stock s WHERE btrim(s.kode_bahan) = btrim(man.kode_bahan)
  )
  UNION ALL
  SELECT
    btrim(mb.kode_bahan) AS kode_bahan,
    btrim(mb.nama_bahan) AS nama_bahan,
    NULLIF(btrim(mb.satuan), ''::text) AS satuan,
    NULL::numeric AS aktual,
    NULL::numeric AS bayangan
  FROM public.spo_master_bahan mb
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spo_stock s WHERE btrim(s.kode_bahan) = btrim(mb.kode_bahan)
  )
    AND NOT EXISTS (
      SELECT 1 FROM public.spo_stock_manual man WHERE btrim(man.kode_bahan) = btrim(mb.kode_bahan)
    )
)
SELECT
  kode_bahan,
  nama_bahan,
  satuan,
  aktual,
  bayangan,
  (nama_bahan ~* '\mroll\M'::text) AS is_roll,
  lower(btrim(regexp_replace(regexp_replace(nama_bahan, '\s+\d+([.,]\d+)?\s*gr\M.*$'::text, ''::text, 'i'::text), '\s+roll\M'::text, ''::text, 'i'::text))) AS jenis,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*gr\M'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS gsm,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)(?:\s+[a-z]+)?\s*$'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS dim1,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)(?:\s+[a-z]+)?\s*$'::text, 'i'::text))[2], ','::text, '.'::text), ''::text))::numeric AS dim2,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*$'::text))[1], ','::text, '.'::text), ''::text))::numeric AS last_num
FROM combined;
