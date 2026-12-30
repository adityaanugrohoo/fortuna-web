import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { quoteRequests } from '../src/db/schema';
import { prosesPenawaran, skemaPenawaran } from '../src/lib/penawaran';
import { verifikasiTurnstile } from '../src/lib/turnstile';
import { siapkanLokal } from './d1';

let lokal: Awaited<ReturnType<typeof siapkanLokal>>;
beforeAll(async () => void (lokal = await siapkanLokal()));
afterAll(() => lokal?.tutup());
beforeEach(async () => void (await lokal.db.delete(quoteRequests)));
afterEach(() => vi.restoreAllMocks());

const benar = {
  nama: ' Budi  ',
  perusahaan: '',
  whatsapp: '0812-3456-7890',
  'unit:Forklift': '2',
  'unit:Tower crane': '1',
  'unit:Gondola': '0',
  kota: 'Karawang',
  catatan: 'Baris 1\nBaris 2',
  setuju: 'ya',
  'cf-turnstile-response': 'token',
};
const kirim = (ubah: Record<string, string> = {}, alat = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...benar, ...ubah })) form.set(k, v);
  return prosesPenawaran(form, {
    db: lokal.db,
    dalamBatas: async () => true,
    verifikasi: async () => true,
    ...alat,
  });
};
const isiTabel = () => lokal.db.select().from(quoteRequests);

test('isian benar tersimpan lebih dulu, lalu pesan WhatsApp tersusun', async () => {
  const hasil = await kirim();
  expect(hasil).toMatchObject({ status: 200, jenis: 'tersimpan' });
  expect(hasil).toHaveProperty(
    'pesan',
    'Halo, saya ingin minta penawaran riksa uji.\nNama: Budi\nAlat:\n- Forklift: 2 unit\n- Tower crane: 1 unit\nLokasi: Karawang\nCatatan: Baris 1\nBaris 2',
  );
  const [baris] = await isiTabel();
  expect(baris).toMatchObject({ name: 'Budi', company: null, whatsapp: '6281234567890', status: 'baru' });
  expect(baris).toMatchObject({
    items: [{ alat: 'Forklift', unit: 2 }, { alat: 'Tower crane', unit: 1 }],
    equipment: 'Forklift, Tower crane',
    units: 3,
  });
  expect(baris.consentAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
});

test('isian salah ditolak per kolom, tidak tersimpan, dan token Turnstile tidak terpakai', async () => {
  const verifikasi = vi.fn(async () => true);
  const hasil = await kirim(
    { nama: '  ', whatsapp: '123', 'unit:Forklift': '0', 'unit:Tower crane': '', kota: '', catatan: 'x'.repeat(1001), setuju: '' },
    { verifikasi },
  );
  expect(hasil).toMatchObject({ status: 422, jenis: 'isian' });
  if (hasil.jenis !== 'isian') throw new Error();
  expect(Object.keys(hasil.galat).sort()).toEqual(['alat', 'catatan', 'kota', 'nama', 'setuju', 'whatsapp']);
  expect(verifikasi).not.toHaveBeenCalled();
  expect(await isiTabel()).toEqual([]);
});

// Satu alat yang salah membatalkan semuanya, dan jumlah alat lain tidak hilang dari isian.
test.each(['1.5', 'abc', '10000', '-1'])('jumlah unit "%s" ditolak', async (unit) => {
  const hasil = await kirim({ 'unit:Tower crane': unit });
  expect(hasil).toMatchObject({ status: 422, galat: { alat: expect.stringContaining('1 sampai 9999') } });
  expect(hasil).toHaveProperty('isian.alat', [{ alat: 'Forklift', unit: '2' }, { alat: 'Tower crane', unit }]);
  expect(await isiTabel()).toEqual([]);
});

test('tanpa alat, alat kosong, dan alat terlalu banyak ditolak', async () => {
  const kosong = await kirim({ 'unit:Forklift': '0', 'unit:Tower crane': '' });
  expect(kosong).toMatchObject({ status: 422, galat: { alat: 'Pilih minimal satu alat.' } });
  expect((await kirim({ 'unit: ': '1' })).status).toBe(422);
  const banyak = Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`unit:Alat ${i}`, '1']));
  expect((await kirim(banyak)).status).toBe(422);
});

test('nomor WhatsApp dalam berbagai penulisan disimpan seragam', () => {
  const nomor = skemaPenawaran.shape.whatsapp;
  for (const n of ['0812 3456 7890', '+62 812-3456-7890', '6281234567890', '81234567890'])
    expect(nomor.parse(n)).toBe('6281234567890');
  for (const n of ['', '0812', '62' + '8'.repeat(20)]) expect(nomor.safeParse(n).success).toBe(false);
});

test('Turnstile gagal, batas terlampaui, dan D1 rusak: tidak pernah mengaku tersimpan', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(await kirim({}, { verifikasi: async () => false })).toMatchObject({ status: 403, jenis: 'verifikasi' });
  expect(await kirim({}, { dalamBatas: async () => false })).toMatchObject({ status: 429, jenis: 'batas' });
  expect(await isiTabel()).toEqual([]);

  const verifikasi = () => Promise.reject(new Error('Turnstile mati'));
  expect(await kirim({}, { verifikasi })).toMatchObject({ status: 503, jenis: 'sistem' });

  const db = { insert: () => ({ values: () => Promise.reject(new Error('gagal params: Budi, 0812')) }) };
  const rusak = await kirim({}, { db });
  expect(rusak).toMatchObject({ status: 503, jenis: 'sistem', pesan: expect.stringContaining('Forklift') });
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/Budi|0812/);
});

test('verifikasi Turnstile menolak bila kunci kosong, token kosong, atau jawaban gagal', async () => {
  await expect(verifikasiTurnstile('t', undefined)).rejects.toThrow();
  expect(await verifikasiTurnstile('', 'r')).toBe(false);
  const jawab = (isi: object, status = 200) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify(isi), { status }));
  jawab({ success: true });
  expect(await verifikasiTurnstile('t', 'r')).toBe(true);
  jawab({ success: false, 'error-codes': ['timeout-or-duplicate'] });
  expect(await verifikasiTurnstile('t', 'r')).toBe(false);
  jawab({ success: false, 'error-codes': ['invalid-input-secret'] });
  await expect(verifikasiTurnstile('t', 'r')).rejects.toThrow();
  jawab({}, 500);
  await expect(verifikasiTurnstile('t', 'r')).rejects.toThrow();
});
