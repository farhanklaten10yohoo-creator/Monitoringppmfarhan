# Cek kesamaan dengan database yang berjalan

## 1. View dan fungsi: bandingkan hash
Jalankan di Supabase SQL Editor (query baru, lalu **Run**):

```sql
select 'view' as tipe, viewname::text as nama,
       md5(regexp_replace(rtrim(definition, E';\n '), '\s+', '', 'g')) as hash
from pg_views where schemaname = 'public'
union all
select 'function', p.proname::text,
       md5(regexp_replace(rtrim(pg_get_functiondef(p.oid), E';\n '), '\s+', '', 'g'))
from pg_proc p where p.pronamespace = 'public'::regnamespace
order by 1, 2;
```

Hash yang diharapkan (dihitung dari file di folder `views/` dan `functions/`; spasi dan baris baru diabaikan):

| tipe | nama | hash |
|---|---|---|
| view | bt_monitoring | `86e309163362eaa19c3cb370a8e440ad` |
| view | monitoring_orders | `1690e533c7e5313634b2a6f1cc400152` |
| view | spo_bpcp | `e90cf20f8ffa0b3831699f1769ec9b0d` |
| view | spo_dashboard | `8cdfc1d0ce4b42f33fa94d170544fc4d` |
| view | spo_file_lines | `b9b4c52ebd1324d06e540e75775ee1fb` |
| view | spo_kertas | `38fc3720d78e95de13426d7373ac4b4e` |
| view | spo_master | `7144f02e2d2bb6be6132cab7d754e0ef` |
| view | spo_stock_parsed | `56e202356f78fd10fceca570d1bc1402` |
| function | bt_add_barang_masuk | `8c38e7461b9f9d3d60e5eddf52e00ac0` |
| function | bt_add_kategori | `7f472aa2e4e6095936db29153c53f5bf` |
| function | bt_add_master | `996fdc193726893cb4ab3b303d3e0dd7` |
| function | spo_replace_stock | `0ea3838e6f869f433aea7c5e6a8a0f00` |

Semua sama = file ini identik dengan yang berjalan. Kalau ada yang beda, kirim nama objeknya.

## 2. Hal yang belum ikut terekspor (tabel)
File `tables/` disusun dari kolom, constraint, default, index, dan policy. Cek yang belum tertangkap:

```sql
select 'trigger' as tipe, tgrelid::regclass::text as objek, pg_get_triggerdef(oid) as detail
from pg_trigger
where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)
union all
select 'kolom_dengan_presisi', c.relname::text || '.' || a.attname::text, format_type(a.atttypid, a.atttypmod)
from pg_attribute a join pg_class c on c.oid = a.attrelid
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0
  and not a.attisdropped and format_type(a.atttypid, a.atttypmod) like '%(%'
union all
select 'extension', extname::text, extversion::text from pg_extension
union all
select 'publication', pubname::text,
       array_to_string(array(select tablename from pg_publication_tables t where t.pubname = p.pubname), ',')
from pg_publication p
order by 1, 2;
```
Hasil kosong untuk `trigger` dan `kolom_dengan_presisi` berarti tidak ada yang terlewat.
