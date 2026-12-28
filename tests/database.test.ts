import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { equipment, gallery, services, settings } from '../src/db/schema';
import { ambilSitus, kontakCadangan } from '../src/lib/konten';
import { siapkanLokal } from './d1';

let lokal: Awaited<ReturnType<typeof siapkanLokal>>;
beforeAll(async () => void (lokal = await siapkanLokal()));
afterAll(() => lokal?.tutup());

test('data perusahaan terisi dan data yang belum ada tetap null', async () => {
  const [s] = await lokal.db.select().from(settings);
  expect(s).toMatchObject({ whatsapp: '6289620182808', phone: '(021) 56924109', postalCode: '17144' });
  expect([s.skNumber, s.skValidUntil, s.nib, s.foundedYear]).toEqual([null, null, null, null]);
});

test('pengaturan hanya boleh satu baris', async () => {
  await expect(
    lokal.db.insert(settings).values({ id: 2, companyName: 'x', whatsapp: '62' }),
  ).rejects.toThrow();
});

test('empat layanan dan enam alat, dasar hukum belum ditinjau', async () => {
  const daftar = await lokal.db.select().from(services);
  expect(daftar).toHaveLength(4);
  expect(daftar.every((l) => l.items.length > 0 && l.legalReviewedAt === null)).toBe(true);
  const alat = await lokal.db.select().from(equipment);
  expect(alat.map((a) => a.key).sort()).toEqual(['forklift', 'genset', 'listrik', 'mobile', 'petir', 'tower']);
  expect(alat.every((a) => a.checklist.length === 6)).toBe(true);
});

test('layanan yang diarsipkan hilang dari situs dan bisa dipulihkan', async () => {
  const slug = () => ambilSitus(lokal.db).then((s) => s.layanan.map((l) => l.slug));
  expect(await slug()).toHaveLength(4);
  await lokal.db.update(services).set({ archivedAt: new Date() }).where(eq(services.id, 4));
  expect(await slug()).not.toContain('penyalur-petir');
  await lokal.db.update(services).set({ archivedAt: null }).where(eq(services.id, 4));
  expect(await slug()).toContain('penyalur-petir');
});

test('menu galeri hanya muncul bila ada isinya', async () => {
  expect((await ambilSitus(lokal.db)).adaGaleri).toBe(false);
  await lokal.db.insert(gallery).values({ title: 'a', alt: 'a', imageKey: 'a', imageWidth: 1, imageHeight: 1 });
  expect((await ambilSitus(lokal.db)).adaGaleri).toBe(true);
});

test('kontak cadangan dipakai bila D1 gagal', async () => {
  const rusak = { batch: () => Promise.reject(new Error('D1 mati')), select: lokal.db.select.bind(lokal.db) };
  expect((await ambilSitus(rusak as never)).kontak).toEqual(kontakCadangan);
});

test('R2 lokal bisa ditulis dan dibaca', async () => {
  await lokal.env.BUCKET.put('cek.txt', 'halo');
  expect(await (await lokal.env.BUCKET.get('cek.txt'))?.text()).toBe('halo');
});
