import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { clients, quoteRequests } from '../src/db/schema';
import { buatSlug, menyebutHukum, tentukanTinjauan, ubahArsip } from '../src/lib/admin/form';
import { periksaGambar, unggahGambar } from '../src/lib/admin/gambar';
import { keHtml } from '../src/lib/admin/markdown';
import { bacaSaringan, daftarPenawaran, eksporCsv, selCsv } from '../src/lib/admin/penawaran';
import { siapkanLokal } from './d1';

let lokal: Awaited<ReturnType<typeof siapkanLokal>>;
beforeAll(async () => void (lokal = await siapkanLokal()));
afterAll(() => lokal?.tutup());

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const jpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
  0xff, 0xc0, 0, 17, 8, 0, 40, 0, 60, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
]);
const webp = Buffer.concat([
  Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8X\x0a\x00\x00\x00', 'latin1'),
  Buffer.from([0, 0, 0, 0, 99, 0, 0, 49, 0, 0, 0, 0]),
]);

test('gambar dikenali dari isinya, bukan nama atau tipenya', async () => {
  expect(periksaGambar(png)).toMatchObject({ tipe: 'image/png', lebar: 1, tinggi: 1 });
  expect(periksaGambar(jpeg)).toMatchObject({ tipe: 'image/jpeg', lebar: 60, tinggi: 40 });
  expect(periksaGambar(webp)).toMatchObject({ tipe: 'image/webp', lebar: 100, tinggi: 50 });

  const unggah = (isi: BlobPart, nama = 'a.png', type = 'image/png') =>
    unggahGambar(lokal.env.BUCKET as unknown as R2Bucket, new File([isi], nama, { type }));
  for (const isi of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'.repeat(3), '<html>'.repeat(20), 'GIF89a'.repeat(9)])
    expect(await unggah(isi)).toHaveProperty('galat');
  expect(await unggah(new Uint8Array(5 * 1024 * 1024 + 1))).toEqual({ galat: 'Ukuran gambar maksimal 5 MB.' });
  expect((await lokal.env.BUCKET.list()).objects).toEqual([]);

  const hasil = await unggah(new Uint8Array(png), '../../jahat.svg', 'image/svg+xml');
  if (!hasil || 'galat' in hasil) throw new Error('seharusnya diterima');
  expect(hasil.key).toMatch(/^[0-9a-f-]{36}\.png$/);
  expect((await lokal.env.BUCKET.head(hasil.key))?.httpMetadata?.contentType).toBe('image/png');
});

test('CSV aman dari formula dan pemisah', () => {
  for (const f of ['=1+1', '+62', '-1', '@SUM(A1)', ' =1', '\t=1', '\r=1', '＝1']) expect(selCsv(f)).toBe(`"'${f}"`);
  expect(selCsv('PT "A"; B')).toBe('"PT ""A""; B"');
  expect(selCsv(null)).toBe('""');
  expect(selCsv(3)).toBe('"3"');
});

test('cari, filter, arsip, dan ekspor penawaran', async () => {
  const dasar = { whatsapp: '6281234567890', equipment: 'Forklift', units: 1, city: 'Bekasi', consentAt: new Date() };
  await lokal.db.insert(quoteRequests).values([
    { ...dasar, name: '=HYPERLINK("http://jahat")', company: 'PT 100% Baja' },
    {
      ...dasar,
      name: 'Sari',
      whatsapp: '6285511112222',
      city: 'Karawang',
      status: 'selesai',
      items: [{ alat: 'Forklift', unit: 2 }, { alat: '=Genset', unit: 1 }],
      equipment: 'Forklift, =Genset',
      units: 3,
    },
  ]);
  const cari = async (q: string) =>
    (await daftarPenawaran(lokal.db, bacaSaringan(new URLSearchParams(q)), 1)).baris.map((b) => b.name);
  expect(await cari('')).toHaveLength(2);
  expect(await cari('cari=0855-1111')).toEqual(['Sari']);
  expect(await cari('cari=karawang')).toEqual(['Sari']);
  expect(await cari('status=selesai')).toEqual(['Sari']);
  expect(await cari('cari=genset'), 'alat kedua ikut dicari').toEqual(['Sari']);
  expect(await cari('status=ngawur')).toHaveLength(2);
  expect(await cari('cari=%25'), 'persen dicari apa adanya').toEqual(['=HYPERLINK("http://jahat")']);
  expect(await cari("cari=' OR 1=1 --")).toEqual([]);

  const csv = await eksporCsv(lokal.db, bacaSaringan(new URLSearchParams()));
  expect(csv.startsWith('\ufeff"ID";"Masuk"')).toBe(true);
  expect(csv).toContain(`"'=HYPERLINK(""http://jahat"")"`);

  expect(csv).toContain('"Forklift (2 unit), =Genset (1 unit)";"3"');
  expect(csv, 'baris dari versi lama').toContain('"Forklift (1 unit)";"1"');

  const [sari] = await lokal.db.select().from(quoteRequests).where(eq(quoteRequests.name, 'Sari'));
  await ubahArsip(lokal.db, quoteRequests, sari.id, 'a@b.id', true);
  expect(await cari('cari=sari')).toEqual([]);
  expect(await cari('arsip=1')).toEqual(['Sari']);
  await ubahArsip(lokal.db, quoteRequests, sari.id, 'a@b.id', false);
  expect(await cari('cari=sari')).toEqual(['Sari']);
});

test('arsip hanya menyentuh baris yang dituju', async () => {
  const [a, b] = await lokal.db.insert(clients).values([{ name: 'A' }, { name: 'B' }]).returning();
  await ubahArsip(lokal.db, clients, a.id, 'a@b.id', true);
  const isi = await lokal.db.select().from(clients);
  expect(isi.find((x) => x.id === a.id)?.archivedAt).toBeInstanceOf(Date);
  expect(isi.find((x) => x.id === b.id)?.archivedAt).toBeNull();
});

test('dasar hukum yang berubah harus ditinjau ulang', () => {
  const lama = { legalReviewedBy: 'Budi', legalReviewedAt: new Date(0) };
  const kosong = { legalReviewedBy: null, legalReviewedAt: null };
  expect(tentukanTinjauan(null, true, true, 'Budi').legalReviewedAt).toBeInstanceOf(Date);
  expect(tentukanTinjauan(lama, false, true, 'Budi')).toEqual(lama);
  expect(tentukanTinjauan(lama, true, true, 'Budi')).toEqual(kosong);
  expect(tentukanTinjauan(lama, false, false, 'Budi')).toEqual(kosong);
  expect(tentukanTinjauan(null, true, true, '')).toEqual(kosong);

  for (const s of ['Permenaker No. 8 Tahun 2020', 'UU No. 1 Tahun 1970', 'sesuai Pasal 5', 'Peraturan Menteri', 'PP Nomor 50'])
    expect(menyebutHukum(s), s).toBe(true);
  for (const s of ['Kapasitas 5 ton, 2 pp', 'Pemeriksaan permukaan', null]) expect(menyebutHukum(s), String(s)).toBe(false);
});

test('Markdown aman dari HTML dan tautan berbahaya', () => {
  const html = keHtml('# Judul\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) **tebal** ![a](data:text/html,x)');
  expect(html).toContain('<h2>Judul</h2>');
  expect(html).toContain('<strong>tebal</strong>');
  expect(html).not.toMatch(/<script|javascript:|data:text|<h1/);
  expect(buatSlug('  Uji Riksa: Crane & Hoist é! ')).toBe('uji-riksa-crane-hoist-e');
});
