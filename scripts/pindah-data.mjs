// Menyalin isi admin lokal (teks, foto, logo) ke database dan penyimpanan online.
//   node scripts/pindah-data.mjs            memeriksa dan menampilkan ringkasan, tidak mengirim apa pun
//   node scripts/pindah-data.mjs --online   mengirim ke Cloudflare (butuh `npx wrangler login`)
//   node scripts/pindah-data.mjs --uji DIR  mengirim ke database lokal lain, untuk mencoba skrip ini
// Permintaan penawaran di komputer ini tidak ikut disalin.
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { getPlatformProxy } from 'wrangler';
import konfigurasi from '../astro.config.mjs';

const TABEL = ['settings', 'services', 'equipment', 'clients', 'industries', 'gallery', 'faqs', 'articles'];
const KERJA = '.wrangler/pindah';
const TIPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const uji = process.argv.indexOf('--uji');
const tujuan = process.argv.includes('--online')
  ? ['--remote']
  : uji > 0 && process.argv[uji + 1]
    ? ['--local', '--persist-to', process.argv[uji + 1]]
    : null;

const jalankan = promisify(execFile);
const wrangler = async (...arg) =>
  (await jalankan(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...arg], { maxBuffer: 1e8 })).stdout;
const berhenti = (pesan) => {
  console.error(`\nBERHENTI: ${pesan}`);
  process.exit(1);
};

// 1. Baca data lokal.
const { env, dispose } = await getPlatformProxy();
const isi = {};
for (const t of TABEL) isi[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results;
const [p] = isi.settings;
if (!p || !isi.services.length) berhenti('Data lokal kosong. Jalankan skrip ini di D:\\fortuna-web.');

const gambar = [
  ...isi.gallery.map((g) => g.image_key),
  ...isi.clients.map((k) => k.logo_key),
  ...isi.articles.map((a) => a.cover_key),
].filter(Boolean);
rmSync(KERJA, { recursive: true, force: true });
mkdirSync(KERJA, { recursive: true });
for (const kunci of gambar) {
  const berkas = await env.BUCKET.get(kunci);
  if (!berkas) berhenti(`Gambar ${kunci} tercatat di database, tetapi berkasnya tidak ada.`);
  writeFileSync(`${KERJA}/${kunci}`, Buffer.from(await berkas.arrayBuffer()));
}
await dispose();

// 2. Ringkasan untuk diperiksa sebelum dikirim.
const DOMAIN_LAMA = 'fortunaprimainsani.com';
const lama = (v) => (v?.endsWith(DOMAIN_LAMA) ? `${v}  <-- masih domain lama` : v);
const kosong = (v) => v ?? '(kosong, tidak tampil)';
console.log(`Alamat situs   : ${lama(konfigurasi.site)}
Email          : ${kosong(lama(p.email))}
Nomor WhatsApp : ${p.whatsapp}
Nomor SK       : ${kosong(p.sk_number)}
SK berlaku s/d : ${kosong(p.sk_valid_until)}
NIB            : ${kosong(p.nib)}
Tahun berdiri  : ${kosong(p.founded_year)}
Jumlah klien   : ${kosong(p.client_count)}
Artikel        : ${isi.articles.filter((a) => !a.archived_at).map((a) => `${a.title} [${a.status}]`).join(', ') || '(tidak ada)'}
Foto galeri    : ${isi.gallery.filter((g) => !g.archived_at).length}
Klien          : ${isi.clients.filter((k) => !k.archived_at).length}
Berkas gambar  : ${gambar.length}`);
if (!tujuan) {
  console.log('\nBelum ada yang dikirim. Bila data di atas sudah benar, jalankan lagi dengan --online.');
  process.exit(0);
}

// 3. Jangan menimpa situs yang sudah dipakai.
const [{ results: [ada] }] = JSON.parse(
  await wrangler('d1', 'execute', 'DB', ...tujuan, '--json', '--command',
    'SELECT (SELECT count(*) FROM gallery) + (SELECT count(*) FROM clients) + (SELECT count(*) FROM articles) AS n'),
);
if (ada.n > 0) berhenti('Database tujuan sudah berisi foto, klien, atau artikel. Tidak ada yang diubah.');

// 4. Gambar dulu, baru database. Bila terputus di sini, skrip aman dijalankan ulang.
const antre = [...gambar];
let selesai = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let kunci; (kunci = antre.shift()); ) {
      const arg = ['r2', 'object', 'put', `fortuna-web/${kunci}`, '--file', `${KERJA}/${kunci}`,
        '--content-type', TIPE[kunci.split('.').pop()], ...tujuan];
      await wrangler(...arg).catch(() => wrangler(...arg)); // satu kali coba ulang
      console.log(`Gambar ${++selesai}/${gambar.length}`);
    }
  }),
);

// 5. Isi awal dari migrasi diganti dengan data lokal. D1 membatalkan seluruh berkas bila ada yang gagal.
const nilai = (v) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
const sql = [
  'PRAGMA defer_foreign_keys = on;',
  ...TABEL.toReversed().map((t) => `DELETE FROM ${t};`),
  ...TABEL.flatMap((t) =>
    isi[t].map((b) => `INSERT INTO ${t} (${Object.keys(b).join(',')}) VALUES (${Object.values(b).map(nilai).join(',')});`),
  ),
].join('\n');
writeFileSync(`${KERJA}/data.sql`, sql);
await wrangler('d1', 'execute', 'DB', ...tujuan, '--yes', '--file', `${KERJA}/data.sql`);

// 6. Bandingkan hasilnya baris demi baris.
for (const t of TABEL) {
  const [{ results }] = JSON.parse(await wrangler('d1', 'execute', 'DB', ...tujuan, '--json', '--command', `SELECT * FROM ${t}`));
  const urut = (d) => JSON.stringify(d.toSorted((a, b) => a.id - b.id));
  if (urut(results) !== urut(isi[t])) berhenti(`Isi tabel ${t} di tujuan berbeda dengan data lokal.`);
}
console.log('\nSelesai. Semua data dan gambar sudah disalin dan cocok.');
