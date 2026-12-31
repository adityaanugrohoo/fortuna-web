import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { articles, gallery, services } from '../src/db/schema';
import { ambilArtikel, ambilBeranda, ambilDaftarArtikel, ambilDetailLayanan } from '../src/lib/konten';
import { siapkanLokal } from './d1';

let lokal: Awaited<ReturnType<typeof siapkanLokal>>;
beforeAll(async () => void (lokal = await siapkanLokal()));
afterAll(() => lokal?.tutup());

test('beranda berisi layanan, tanya jawab, dan bidang usaha, tanpa klien, panduan, atau foto karangan', async () => {
  const b = await ambilBeranda(lokal.db);
  expect([b.layanan.length, b.tanya.length, b.klien.length]).toEqual([4, 5, 0]);
  expect([b.usaha.length, b.panduan.length, b.foto.length]).toEqual([5, 0, 0]);
});

test('beranda memuat semua foto sesuai urutan galeri, tanpa yang diarsipkan', async () => {
  const foto = (title: string, sort: number, archivedAt?: Date) =>
    ({ title, alt: title, imageKey: title, imageWidth: 4, imageHeight: 3, sort, archivedAt });
  await lokal.db.insert(gallery).values([foto('d', 4), foto('c', 3), foto('arsip', 0, new Date()), foto('b', 2), foto('a', 1)]);
  expect((await ambilBeranda(lokal.db)).foto.map((f) => f.title)).toEqual(['a', 'b', 'c', 'd']);
});

test('dasar hukum layanan baru keluar setelah ditinjau Ahli K3', async () => {
  const slug = 'penyalur-petir';
  expect((await ambilDetailLayanan(lokal.db, slug))?.legalBasis).toBeNull();
  await lokal.db.update(services).set({ legalReviewedAt: new Date() }).where(eq(services.slug, slug));
  expect((await ambilDetailLayanan(lokal.db, slug))?.legalBasis).toContain('PER.02/MEN/1989');
});

test('layanan yang tidak ada atau tidak terbit tidak bisa dibuka', async () => {
  expect(await ambilDetailLayanan(lokal.db, 'tidak-ada')).toBeNull();
  await lokal.db.update(services).set({ published: false }).where(eq(services.id, 1));
  expect(await ambilDetailLayanan(lokal.db, 'pesawat-angkat-angkut')).toBeNull();
});

test('hanya artikel terbit yang tampil, dan yang menyebut hukum harus ditinjau', async () => {
  const dasar = { title: 'x', excerpt: 'x', bodyMd: 'x', bodyHtml: '<p>x</p>', publishedAt: new Date() };
  await lokal.db.insert(articles).values([
    { ...dasar, slug: 'draf' },
    { ...dasar, slug: 'terbit', status: 'terbit' },
    { ...dasar, slug: 'arsip', status: 'terbit', archivedAt: new Date() },
    { ...dasar, slug: 'hukum', status: 'terbit', mentionsLaw: true },
    { ...dasar, slug: 'hukum-ok', status: 'terbit', mentionsLaw: true, legalReviewedAt: new Date() },
  ]);
  expect((await ambilDaftarArtikel(lokal.db)).map((a) => a.slug).sort()).toEqual(['hukum-ok', 'terbit']);
  expect((await ambilBeranda(lokal.db)).panduan.map((a) => a.slug).sort()).toEqual(['hukum-ok', 'terbit']);
  for (const s of ['draf', 'arsip', 'hukum']) expect(await ambilArtikel(lokal.db, s)).toBeNull();
  expect(await ambilArtikel(lokal.db, 'terbit')).not.toBeNull();
});
