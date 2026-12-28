import { z } from 'zod';
import type { Db } from '../db';
import { quoteRequests } from '../db/schema';

const satuBaris = (maks: number) =>
  z
    .string()
    .transform((s) => s.replace(/\p{Cc}+/gu, ' ').trim())
    .pipe(z.string().max(maks, `Maksimal ${maks} karakter.`));
const wajib = (maks: number, pesan: string) => satuBaris(maks).pipe(z.string().min(1, pesan));

/** Menerima 0896…, 62896…, +62 896…, dan 896…; disimpan sebagai 62896… */
export const nomorWhatsapp = z
  .string()
  .transform((s) => {
    const angka = s.replace(/\D/g, '');
    if (angka.startsWith('62')) return angka;
    return '62' + angka.replace(/^0/, '');
  })
  .pipe(z.string().regex(/^62[1-9]\d{7,12}$/, 'Tulis nomor yang aktif, contoh: 0812 3456 7890.'));

export const skemaPenawaran = z.object({
  nama: wajib(100, 'Tulis nama Anda.'),
  perusahaan: satuBaris(150),
  whatsapp: nomorWhatsapp,
  alat: wajib(100, 'Pilih jenis alat.'),
  unit: z.coerce
    .number('Tulis jumlah unit dengan angka.')
    .int('Tulis jumlah unit dengan angka bulat.')
    .min(1, 'Jumlah unit minimal 1.')
    .max(9999, 'Jumlah unit maksimal 9999.'),
  kota: wajib(100, 'Tulis kota atau kabupaten lokasi alat.'),
  catatan: z.string().trim().max(1000, 'Maksimal 1000 karakter.'),
  setuju: z.literal('ya', 'Centang persetujuan kebijakan privasi untuk melanjutkan.'),
});
export type Penawaran = z.infer<typeof skemaPenawaran>;
export type Kolom = keyof Penawaran;
export type Isian = Record<Kolom, string>;

export const susunPesan = (p: Omit<Penawaran, 'setuju'>) =>
  [
    'Halo, saya ingin minta penawaran riksa uji.',
    `Nama: ${p.nama}`,
    p.perusahaan && `Perusahaan: ${p.perusahaan}`,
    `Alat: ${p.alat}`,
    `Jumlah: ${p.unit} unit`,
    `Lokasi: ${p.kota}`,
    p.catatan && `Catatan: ${p.catatan}`,
  ]
    .filter(Boolean)
    .join('\n');

export type Hasil =
  | { status: 200; jenis: 'tersimpan'; pesan: string }
  | { status: 422; jenis: 'isian'; galat: Partial<Record<Kolom, string>>; isian: Isian }
  | { status: 403; jenis: 'verifikasi'; isian: Isian }
  | { status: 429; jenis: 'batas'; isian: Isian; pesan?: string }
  | { status: 503; jenis: 'sistem'; isian: Isian; pesan?: string };

interface Alat {
  db: Db;
  dalamBatas: () => Promise<boolean>;
  /** true = manusia, false = ditolak. Melempar galat bila layanan verifikasi tidak bisa dihubungi. */
  verifikasi: (token: string) => Promise<boolean>;
}

export async function prosesPenawaran(form: FormData, alat: Alat): Promise<Hasil> {
  const teks = (k: string) => {
    const v = form.get(k);
    return typeof v === 'string' ? v : '';
  };
  const isian = Object.fromEntries(
    Object.keys(skemaPenawaran.shape).map((k) => [k, teks(k)]),
  ) as Isian;

  const hasil = skemaPenawaran.safeParse(isian);
  if (!hasil.success) {
    const galat: Partial<Record<Kolom, string>> = {};
    for (const i of hasil.error.issues) galat[i.path[0] as Kolom] ??= i.message;
    return { status: 422, jenis: 'isian', galat, isian };
  }
  const pesan = susunPesan(hasil.data);

  try {
    if (!(await alat.dalamBatas())) return { status: 429, jenis: 'batas', isian, pesan };
    if (!(await alat.verifikasi(teks('cf-turnstile-response'))))
      return { status: 403, jenis: 'verifikasi', isian };
    const { nama, perusahaan, whatsapp, alat: jenisAlat, unit, kota, catatan } = hasil.data;
    await alat.db.insert(quoteRequests).values({
      name: nama,
      company: perusahaan || null,
      whatsapp,
      equipment: jenisAlat,
      units: unit,
      city: kota,
      notes: catatan || null,
      consentAt: new Date(),
    });
    return { status: 200, jenis: 'tersimpan', pesan };
  } catch (error) {
    // Hanya jenis galatnya yang dicatat: pesan galat D1 bisa memuat data pengirim.
    console.error('Penawaran gagal disimpan:', error instanceof Error ? error.name : typeof error);
    return { status: 503, jenis: 'sistem', isian, pesan };
  }
}
