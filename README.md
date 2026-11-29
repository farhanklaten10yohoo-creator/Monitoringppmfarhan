# Monitoring App (Next.js + Supabase)

## Setup
1. `npm install`
2. Salin `.env.local.example` -> `.env.local`, isi URL & anon key Supabase.
3. Supabase > SQL Editor > jalankan isi `supabase/schema.sql`.
4. Supabase > Authentication > Users > Add user (centang Auto Confirm):
   - Email    : `username@monitoring.local`  (contoh: `budi@monitoring.local`)
   - Password : bebas
   - User Metadata (opsional, untuk nama tampilan): `{"username":"Budi"}`
   Di login, user cukup mengetik `budi` (domain ditambahkan otomatis, lihat `src/lib/config.js`).
5. `npm run dev` -> http://localhost:3000

## Yang perlu disesuaikan
`src/lib/config.js` -> `COLUMN_ALIASES`: daftar nama kolom header Excel untuk setiap field.
Kalau upload bilang kolom tidak ditemukan, tambahkan nama header Excel kamu di sana.
