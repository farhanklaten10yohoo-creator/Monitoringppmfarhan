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


## Alarm SPO + pengingat Telegram & WhatsApp (Fonnte)

1. Jalankan `supabase/alarm.sql` di Supabase (SQL Editor). Aman diulang.
2. **Telegram (opsional):** buat bot lewat @BotFather (`/newbot`), salin token. Kirim satu pesan ke bot (atau tambahkan bot ke grup), lalu buka `https://api.telegram.org/bot<TOKEN>/getUpdates` untuk melihat `chat.id`.
3. **WhatsApp via Fonnte (opsional):** daftar di https://fonnte.com -> tambah Device -> scan QR WA -> salin **Token**. Untuk kirim ke Grup WA, ambil ID grup berakhiran `@g.us` dari menu Group di dashboard Fonnte.
4. Isi Environment Variables di `.env.local` & Vercel (lalu Redeploy):
   - `TELEGRAM_BOT_TOKEN`  token dari BotFather
   - `TELEGRAM_CHAT_ID`    chat id Telegram (boleh beberapa, pisahkan koma; grup berawalan minus)
   - `FONNTE_TOKEN`        device token dari dashboard Fonnte
   - `FONNTE_TARGET`       nomor WA (contoh `6281234567890`) atau ID grup WA (`1203630xxx@g.us`), boleh beberapa pisahkan koma
   - `SUPABASE_SERVICE_ROLE_KEY`  Supabase > Project Settings > API > service_role (RAHASIA, jangan pakai awalan NEXT_PUBLIC_)
   - `CRON_SECRET`         teks acak panjang buatan sendiri
5. Pengiriman otomatis tiap hari 07.00 WIB lewat `vercel.json` (jadwal `0 0 * * *` = UTC) akan mengirim ke semua kanal (Telegram dan/atau WhatsApp) yang env-nya terisi. Di paket Hobby jadwal harian bisa meleset hingga 1 jam.
6. Tombol "Kirim ke Telegram", "Kirim ke WhatsApp", dan masing-masing tombol "Tes" ada di panel lonceng alarm.
