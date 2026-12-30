# Fortuna Web

Website company profile: Astro (TypeScript), Tailwind CSS, Drizzle ORM, Zod, jose, Cloudflare Workers + D1 + R2.

## Syarat

Node.js 24 LTS (`nvm install 24.24.0`, lalu `nvm use 24.24.0`).

## Persiapan pertama

```powershell
npm install
npx playwright install chromium
Copy-Item .dev.vars.example .dev.vars
npm run types
npm run db:migrate:local
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan di http://localhost:4321 |
| `npm run build` | Build produksi ke `dist/` |
| `npm run preview` | Menjalankan hasil build secara lokal |
| `npm run check` | Type check |
| `npm test` | Tes Vitest, termasuk baca/tulis D1 dan R2 lokal |
| `npm run test:e2e` | Tes Playwright: situs publik dan penolakan admin pada hasil build, halaman admin pada dev server. Database terpisah, butuh internet untuk Turnstile |
| `npm run types` | Perbarui tipe binding setelah mengubah `wrangler.jsonc` |
| `npm run db:generate` | Buat migrasi dari `src/db/schema.ts` ke `drizzle/` |
| `npm run db:migrate:local` | Terapkan migrasi ke D1 lokal |

## D1 dan R2 lokal

Binding `DB` (D1) dan `BUCKET` (R2) diatur di `wrangler.jsonc`. Datanya disimpan di `.wrangler/`, tanpa login Cloudflare. Menghapus folder itu mengosongkan data lokal.

```powershell
npx wrangler d1 execute DB --local --command "SELECT 1"
```

Belum ada resource online. Jangan memakai `--remote` atau `wrangler deploy` sebelum resource itu disiapkan.

## Admin

`npm run dev`, lalu buka http://localhost:4321/admin. Login tiruan memakai `DEV_ADMIN_EMAIL` dari `.dev.vars` dan hanya ada di dev server. Pada hasil build, kodenya tidak ikut (diperiksa oleh `tests/e2e/akses.spec.ts`), jadi `npm run preview` selalu menolak `/admin`.

Beranda memakai data dari menu admin: Klien (logo), Bidang usaha, Layanan (juga menjadi isi pemilih alat), dan Artikel (tiga terbaru menjadi Panduan). Bagian yang datanya kosong tidak tampil.

Satu permintaan penawaran bisa berisi banyak alat (`quote_requests.items`). Kolom `equipment` dan `units` berisi ringkasannya untuk pencarian dan daftar.

Hapus berarti arsip. Dasar hukum layanan dan artikel yang menyebut peraturan tidak tampil sampai ditandai sudah ditinjau Ahli K3.

## Sebelum online

1. Buat D1 dan R2, isi `database_id` di `wrangler.jsonc`, lalu jalankan migrasi. R2 perlu diaktifkan di dashboard dan bisa menagih bila melewati kuota gratis.
2. Buat aplikasi Cloudflare Access untuk `/admin` dan `/api/admin`, dengan daftar email yang diizinkan. Isi `ACCESS_TEAM_DOMAIN` (contoh: `nama-tim.cloudflareaccess.com`) dan `ACCESS_AUD` di `wrangler.jsonc`. Selama kosong, semua orang ditolak.
3. Buat widget Turnstile. Isi `TURNSTILE_SITE_KEY` di `wrangler.jsonc` dan simpan `TURNSTILE_SECRET_KEY` sebagai secret. Jangan memakai kunci uji.
4. Pasang domain `fortunaprimainsani.com` sebagai custom domain. `workers.dev` dan preview URL sudah dimatikan.
5. Periksa waktu CPU Worker di dashboard. Batas paket gratis 10 ms per permintaan.

URL website lama dialihkan lewat `public/_redirects`.

## Rahasia

Simpan rahasia lokal di `.dev.vars` (contohnya ada di `.dev.vars.example`, berisi kunci uji Turnstile). Berkas `.env` dan `.dev.vars` diabaikan Git.

## Catatan versi

- `@astrojs/cloudflare` tetap di v14 karena v15 mengganti Wrangler dengan CLI `cf`.
- TypeScript tetap di v6 karena `@astrojs/check` belum mendukung v7.
- Jangan jalankan `npm audit fix --force`: perintah itu menurunkan Astro ke versi lama.

Folder `referensi/` berisi contoh desain dan logo asli. `backup/` berisi salinan database dan gambar lokal beserta cara mengembalikannya. Keduanya tidak ikut di-build, dan isi `backup/` tidak masuk Git.
