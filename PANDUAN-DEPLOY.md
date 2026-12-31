# Panduan memasang situs di Cloudflare

Kerjakan berurutan. Website lama dan email tetap jalan sampai Tahap 8.
Semua perintah dijalankan di PowerShell, di folder `D:\fortuna-web`.

Jangan kirim kata sandi, secret key, atau kode OTP kepada siapa pun, termasuk lewat chat.

## Tahap 1. Sebelum mulai

- [ ] **Perpanjang domain.** `fortunaprimainsani.com` habis 1 Februari 2027 (registrar: CV. Jogjacamp). Kalau lewat, website dan email mati.
- [ ] Jangan berhenti berlangganan hosting lama. Email masih ada di sana.
- [ ] Siapkan akses ke akun tempat domain dibeli (untuk mengganti nameserver) dan ke cPanel hosting lama.
- [ ] Di http://localhost:4321/admin, ganti data percobaan dengan data resmi, atau kosongkan (yang kosong tidak tampil):
  - Pengaturan: nomor SK, masa berlaku SK, NIB, tahun berdiri, nomor WhatsApp
  - Artikel: arsipkan "test artikel"
  - Layanan: dasar hukum hanya boleh ditandai "sudah ditinjau" bila benar-benar sudah diperiksa Ahli K3
- [ ] Periksa ringkasannya. Perintah ini belum mengirim apa pun:

```powershell
node scripts/pindah-data.mjs
```

## Tahap 2. Akun Cloudflare dan domain

1. Daftar di https://dash.cloudflare.com, lalu aktifkan verifikasi dua langkah di profil akun.
2. Tambahkan domain `fortunaprimainsani.com`, pilih paket **Free**.
3. Cloudflare memindai DNS lama, tetapi hasilnya bisa tidak lengkap. Cocokkan dengan **Zone Editor di cPanel**, lalu pastikan isinya seperti ini. Semua **DNS only** (awan abu-abu):

| Jenis | Nama | Isi | Catatan |
|---|---|---|---|
| A | `@` | 103.65.237.122 | Website lama, diganti di Tahap 8 |
| CNAME | `www` | fortunaprimainsani.com | |
| **A** | `mail` | 103.65.237.122 | **Diubah.** Sebelumnya CNAME ke domain utama |
| **MX** | `@` | mail.fortunaprimainsani.com (prioritas 0) | **Diubah.** Sebelumnya ke domain utama |
| A | `webmail`, `cpanel`, `ftp`, `autodiscover`, `autoconfig` | 103.65.237.122 | Satu catatan untuk tiap nama |
| TXT | `@` | `v=spf1 ...` | Salin persis dari cPanel |
| TXT | `default._domainkey` | `v=DKIM1; ...` | Salin persis dan utuh dari cPanel |

   Dua baris yang diubah itu penting. Tanpa itu, email berhenti masuk saat website pindah di Tahap 8.

4. Cloudflare menampilkan dua nameserver. Di akun tempat domain dibeli, ganti `ns1` sampai `ns4.serverawan.com` dengan kedua nameserver itu.
5. Tunggu sampai status domain **Active**. Biasanya beberapa menit, paling lama sekitar 24 jam.
6. **Uji:** website lama masih terbuka, lalu kirim dan terima satu email dari alamat Gmail. Jangan lanjut kalau email bermasalah.
7. Periksa aplikasi email di HP dan komputer kantor. Kalau server masuk/keluarnya tertulis `fortunaprimainsani.com`, ganti menjadi `mail.fortunaprimainsani.com`.

## Tahap 3. Database dan penyimpanan foto

1. Di dashboard buka **Storage & databases > R2** dan aktifkan. Cloudflare meminta kartu atau metode pembayaran. Kuota gratisnya 10 GB per bulan, sedangkan foto dan logo saat ini hanya beberapa MB, tetapi pemakaian di atas kuota ditagih.
2. Masuk dari komputer ini. Browser terbuka, lalu Anda menyetujui aksesnya:

```powershell
npx wrangler login
```

3. Buat tempat foto dan database:

```powershell
npx wrangler r2 bucket create fortuna-web --location apac
```

```powershell
npx wrangler d1 create fortuna-web --location apac
```

   Kalau ditanya apakah konfigurasi mau ditambahkan otomatis, jawab **tidak**. Salin `database_id` yang muncul.

## Tahap 4. Login admin (Cloudflare Access)

1. Buka **Zero Trust** di dashboard. Pilih nama tim dan paket **Free** (sampai 50 pengguna). Alamat timnya menjadi `nama-tim.cloudflareaccess.com`.
2. **Integrations > Identity providers > Add new > One-time PIN**, supaya admin masuk dengan kode yang dikirim ke email.
3. **Access controls > Applications > Create new application > Self-hosted and private**. Beri nama `Admin Fortuna`, lalu tambahkan alamat berikut lewat **Add public hostname**:

| Subdomain | Domain | Path |
|---|---|---|
| `baru` | fortunaprimainsani.com | `admin` |
| `baru` | fortunaprimainsani.com | `admin/*` |
| `baru` | fortunaprimainsani.com | `api/admin/*` |

4. Buat policy: Action **Allow**, Include **Emails**, lalu isi alamat email admin satu per satu. Jangan memilih "Everyone".
5. Simpan. Buka **Edit > Additional settings**, lalu salin **Application Audience (AUD) Tag**.

## Tahap 5. Pencegah robot (Turnstile)

1. Di dashboard buka **Turnstile > Add widget**. Mode **Managed**.
2. Hostname: tambahkan `fortunaprimainsani.com` dan `baru.fortunaprimainsani.com`.
3. Salin **Site Key** (boleh terlihat umum) dan **Secret Key** (rahasia, dipakai di Tahap 7).

## Tahap 6. Isi `wrangler.jsonc`

Keempat nilai ini bukan rahasia, jadi boleh diisi sendiri atau diberikan ke Claude untuk diisikan:

```jsonc
"vars": {
  "ACCESS_TEAM_DOMAIN": "nama-tim.cloudflareaccess.com",
  "ACCESS_AUD": "AUD dari Tahap 4",
  "TURNSTILE_SITE_KEY": "Site Key dari Tahap 5"
},
"routes": [{ "pattern": "baru.fortunaprimainsani.com", "custom_domain": true }],
// di d1_databases:
"database_id": "ID dari Tahap 3",
```

Biarkan `preview_database_id` apa adanya.

## Tahap 7. Pasang di alamat percobaan

Jalankan satu per satu. Lanjut hanya kalau tidak ada galat.

```powershell
npm run build
```

```powershell
npx wrangler d1 migrations apply DB --remote
```

```powershell
node scripts/pindah-data.mjs --online
```

```powershell
npx wrangler deploy
```

```powershell
npx wrangler secret put TURNSTILE_SECRET_KEY
```

Perintah terakhir meminta Secret Key dari Tahap 5. Tempel, lalu tekan Enter.

Pemindahan data mengisi database kosong satu kali saja. Skripnya menolak berjalan bila database online sudah berisi foto, klien, atau artikel. Permintaan penawaran percobaan di komputer ini tidak ikut.

**Uji di https://baru.fortunaprimainsani.com** (sertifikatnya bisa perlu beberapa menit):

- [ ] Beranda, Galeri, logo klien, dan semua halaman layanan tampil, di HP dan komputer
- [ ] `/admin` meminta kode email. Email terdaftar bisa masuk, email lain ditolak
- [ ] `/admin/klien` di jendela penyamaran juga meminta kode
- [ ] Unggah satu foto lewat admin, pastikan tampil, lalu arsipkan
- [ ] Kirim satu permintaan penawaran: WhatsApp terbuka dan datanya masuk ke admin
- [ ] Unduh CSV di halaman permintaan penawaran
- [ ] Dashboard > Worker `fortuna-web` > Metrics: waktu CPU di bawah 10 ms dan tidak ada galat

## Tahap 8. Pindahkan domain utama

Lakukan saat sepi. Catat dulu isi DNS yang dihapus (A `@` = 103.65.237.122).

1. Di **DNS > Records**, hapus catatan **A `@`** saja. Jangan sentuh MX, `mail`, atau TXT.
2. Di `wrangler.jsonc`:

```jsonc
"routes": [
  { "pattern": "fortunaprimainsani.com", "custom_domain": true },
  { "pattern": "baru.fortunaprimainsani.com", "custom_domain": true }
],
```

3. Pasang lagi:

```powershell
npm run build
```

```powershell
npx wrangler deploy
```

4. Di aplikasi Access `Admin Fortuna`, ubah ketiga alamatnya dari subdomain `baru` menjadi tanpa subdomain. AUD-nya tetap sama. Sebelum langkah ini selesai, `/admin` di domain utama menolak semua orang.
5. Ubah `www` menjadi catatan **A** ke `192.0.2.0`, **Proxied** (awan oranye). Lalu **Rules > Redirect Rules**, buat aturan: dari `https://www.*` ke `https://${1}`, status 301, pertahankan query string.
6. **SSL/TLS > Edge Certificates**: nyalakan **Always Use HTTPS**.
7. **Uji lagi** daftar Tahap 7 di https://fortunaprimainsani.com, lalu kirim dan terima email sekali lagi.

**Kalau bermasalah:** hapus custom domain `fortunaprimainsani.com` dari Worker (**Settings > Domains & Routes**), lalu buat lagi A `@` = 103.65.237.122, DNS only. Website lama kembali.

## Tahap 9. Sesudah tayang

- Daftarkan `https://fortunaprimainsani.com/sitemap.xml` di Google Search Console.
- Cek admin setiap hari. Belum ada pemberitahuan email saat permintaan penawaran masuk.
- Matikan halaman ulasan di GitHub Pages dan kembalikan repositori GitHub menjadi privat.
- Setelah beberapa hari lancar, hapus alamat `baru` dari `wrangler.jsonc` dan Turnstile.
- Hosting lama tetap diperlukan selama email masih di sana.

## Memperbarui situs nanti

Isi situs (foto, klien, artikel) diubah lewat `/admin` online. Perubahan di admin lokal tidak ikut terkirim.
Perubahan kode dipasang dengan `npm run build`, lalu `npx wrangler deploy`. Kalau ada migrasi baru, jalankan `npx wrangler d1 migrations apply DB --remote` sebelum deploy.
