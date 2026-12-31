# Panduan memasang situs di Cloudflare

Situs dipasang di domain baru, **fortunapjk3.com**. Domain, hosting, dan website lama (`fortunaprimainsani.com`) tidak disentuh sama sekali.

Kerjakan berurutan. Semua perintah dijalankan di PowerShell, di folder `D:\fortuna-web`.

Jangan kirim kata sandi, secret key, atau kode OTP kepada siapa pun, termasuk lewat chat.

## Tahap 1. Akun Cloudflare dan domain baru

Akun dan domain sebaiknya memakai email yang dikuasai owner dan tidak bergantung pada domain lama, misalnya Gmail khusus perusahaan. Simpan aksesnya di lebih dari satu orang, supaya tidak terkunci lagi seperti domain lama.

- [x] Domain `fortunapjk3.com` dibeli di Cloudflare
- [ ] Email verifikasi domain sudah diklik. Kalau tidak, domain bisa ditahan
- [ ] Verifikasi dua langkah menyala di profil akun, dan kode cadangannya disimpan
- [ ] **Auto-renew** domain menyala

## Tahap 2. Email dengan domain baru

Email `sales@fortunaprimainsani.com` ikut mati kalau domain lama tidak diperpanjang (habis 1 Februari 2027). Jangan tampilkan alamat itu di situs baru.

Cloudflare Email Routing meneruskan email masuk ke kotak yang sudah ada, misalnya Gmail, tanpa biaya:

1. Di dashboard buka domain baru, lalu **Email Routing**. Tambahkan alamat tujuan (Gmail perusahaan) dan klik tautan verifikasi yang masuk ke sana.
2. Buat aturan: `sales` di domain baru, **Send to an email**, ke alamat tujuan tadi.
3. Setujui penambahan catatan DNS yang diminta, lalu coba kirim email ke `sales@fortunapjk3.com` dari alamat lain.

Ini hanya untuk **menerima**. Balasan dari Gmail akan tampak dari alamat Gmail. Untuk mengirim sebagai `sales@fortunapjk3.com`, perlu layanan email berbayar seperti Google Workspace atau Zoho Mail; layanan itu menggantikan Email Routing.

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
2. **Login Google.** Di https://console.cloud.google.com buat proyek, isi Consent Screen (**External**), lalu buat OAuth client **Web application**:
   - Authorized JavaScript origins: `https://sufortuna.cloudflareaccess.com`
   - Authorized redirect URIs: `https://sufortuna.cloudflareaccess.com/cdn-cgi/access/callback`

   Di Cloudflare buka **Integrations > Identity providers > Add an identity provider > Google**, tempel Client ID dan Client Secret, simpan, lalu klik **Test**.
3. **Access controls > Applications > Create new application > Self-hosted and private**. Beri nama `Admin Fortuna`, lalu tambahkan alamat berikut lewat **Add public hostname**. Subdomain dikosongkan:

| Subdomain | Domain | Path |
|---|---|---|
| (kosong) | fortunapjk3.com | `admin` |
| (kosong) | fortunapjk3.com | `admin/*` |
| (kosong) | fortunapjk3.com | `api/admin/*` |

4. Buat policy: Action **Allow**, Include **Emails**, lalu isi alamat Gmail admin satu per satu. Pilih **Google** sebagai satu-satunya cara login. Jangan memilih "Everyone", dan jangan memakai email domain lama.
5. Simpan. Buka **Edit > Additional settings**, lalu salin **Application Audience (AUD) Tag**.

## Tahap 5. Pencegah robot (Turnstile)

1. Di dashboard buka **Turnstile > Add widget**. Mode **Managed**.
2. Hostname: `fortunapjk3.com`.
3. Salin **Site Key** (boleh terlihat umum) dan **Secret Key** (rahasia, dipakai di Tahap 7).

## Tahap 6. Isi data dan pengaturan

**Isi situs.** Di http://localhost:4321/admin, ganti data percobaan dengan data resmi, atau kosongkan (yang kosong tidak tampil):

- [ ] Pengaturan: email, nomor WhatsApp, nomor SK, masa berlaku SK, NIB, tahun berdiri
- [ ] Artikel: arsipkan "test artikel"
- [ ] Layanan: dasar hukum hanya boleh ditandai "sudah ditinjau" bila benar-benar sudah diperiksa Ahli K3

**Berkas pengaturan.** Nilai ini bukan rahasia, jadi boleh diisi sendiri atau diberikan ke Claude untuk diisikan.

Alamat situs di `astro.config.mjs` dan `routes` di `wrangler.jsonc` sudah diisi `fortunapjk3.com`.

Di `src/lib/konten.ts`, bagian `kontakCadangan` (dipakai kalau database sedang gangguan), samakan `email` dan `whatsapp` dengan Pengaturan.

`wrangler.jsonc` sudah berisi alamat tim, AUD, Site Key, dan ID database. Biarkan `preview_database_id` apa adanya.

**Periksa.** Perintah ini belum mengirim apa pun. Pastikan tidak ada tulisan "masih domain lama":

```powershell
node scripts/pindah-data.mjs
```

## Tahap 7. Pasang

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

**Uji di https://fortunapjk3.com** (sertifikatnya bisa perlu beberapa menit):

- [ ] Beranda, Galeri, logo klien, dan semua halaman layanan tampil, di HP dan komputer
- [ ] `/admin` meminta login Google. Email terdaftar bisa masuk, email lain ditolak
- [ ] `/admin/klien` di jendela penyamaran juga meminta login
- [ ] Unggah satu foto lewat admin, pastikan tampil, lalu arsipkan
- [ ] Kirim satu permintaan penawaran: WhatsApp terbuka dan datanya masuk ke admin
- [ ] Unduh CSV di halaman permintaan penawaran
- [ ] Dashboard > Worker `fortuna-web` > Metrics: waktu CPU di bawah 10 ms dan tidak ada galat

Kalau ada yang bermasalah, website lama tidak terpengaruh. Alamat baru jangan disebarkan dulu sampai semua butir di atas lancar.

## Tahap 8. Sesudah lancar

1. **Alamat `www`.** Di **DNS > Records** tambahkan catatan **A**, nama `www`, isi `192.0.2.0`, **Proxied** (awan oranye). Lalu **Rules > Redirect Rules**, buat aturan: dari `https://www.*` ke `https://${1}`, status 301, pertahankan query string.
2. **SSL/TLS > Edge Certificates**: nyalakan **Always Use HTTPS**.
3. **Google.** Daftarkan `https://fortunapjk3.com/sitemap.xml` di Google Search Console, lalu ganti alamat website dan nomor telepon di Google Business Profile bila ada.
4. **Beri tahu klien.** Website lama tidak bisa dialihkan ke yang baru, jadi keduanya akan muncul di Google. Ganti alamat website dan email di kop surat, kartu nama, brosur, tanda tangan email, dan media sosial.
5. Cek admin setiap hari. Belum ada pemberitahuan email saat permintaan penawaran masuk.
6. Matikan halaman ulasan di GitHub Pages dan kembalikan repositori GitHub menjadi privat.

**Tentang domain lama.** Setelah habis masa berlakunya, domain itu bisa dibeli orang lain, termasuk untuk menerima email yang masih dikirim ke `sales@fortunaprimainsani.com`. Kalau akun penting (bank, OSS, pajak, media sosial) masih memakai email itu, ganti sekarang. Owner juga bisa menghubungi registrar CV. Jogjacamp dengan dokumen perusahaan untuk meminta aksesnya kembali.

## Memperbarui situs nanti

Isi situs (foto, klien, artikel) diubah lewat `/admin` online. Perubahan di admin lokal tidak ikut terkirim.
Perubahan kode dipasang dengan `npm run build`, lalu `npx wrangler deploy`. Kalau ada migrasi baru, jalankan `npx wrangler d1 migrations apply DB --remote` sebelum deploy.
