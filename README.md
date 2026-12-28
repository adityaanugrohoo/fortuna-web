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
| `npm run test:e2e` | Tes Playwright terhadap hasil build (migrasi, build, dan preview dijalankan otomatis, dengan database terpisah) |
| `npm run types` | Perbarui tipe binding setelah mengubah `wrangler.jsonc` |
| `npm run db:generate` | Buat migrasi dari `src/db/schema.ts` ke `drizzle/` |
| `npm run db:migrate:local` | Terapkan migrasi ke D1 lokal |

## D1 dan R2 lokal

Binding `DB` (D1) dan `BUCKET` (R2) diatur di `wrangler.jsonc`. Datanya disimpan di `.wrangler/`, tanpa login Cloudflare. Menghapus folder itu mengosongkan data lokal.

```powershell
npx wrangler d1 execute DB --local --command "SELECT 1"
```

Belum ada resource online. Jangan memakai `--remote` atau `wrangler deploy` sebelum resource itu disiapkan.

## Rahasia

Simpan rahasia lokal di `.dev.vars` (contohnya ada di `.dev.vars.example`, berisi kunci uji Turnstile). Berkas `.env` dan `.dev.vars` diabaikan Git.

## Catatan versi

- `@astrojs/cloudflare` tetap di v14 karena v15 mengganti Wrangler dengan CLI `cf`.
- TypeScript tetap di v6 karena `@astrojs/check` belum mendukung v7.
- Jangan jalankan `npm audit fix --force`: perintah itu menurunkan Astro ke versi lama.

Folder `referensi/` berisi contoh desain dan tidak ikut di-build.
