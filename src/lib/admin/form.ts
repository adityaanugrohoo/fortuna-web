import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db';
import { articles, clients, equipment, faqs, gallery, industries, quoteRequests, services } from '../../db/schema';

export const BATAS_GAMBAR = 5 * 1024 * 1024;

/** Form admin, dibatasi ukurannya sebelum dibaca. null = terlalu besar atau rusak. */
export async function bacaForm(request: Request, maks = 200_000): Promise<FormData | null> {
  const ukuran = Number(request.headers.get('content-length'));
  if (!ukuran || ukuran > maks) return null;
  return request.formData().catch(() => null);
}

export type Galat = Record<string, string>;
export type Isian = Record<string, string>;

export const isianDari = (form: FormData): Isian =>
  Object.fromEntries([...form].filter((x): x is [string, string] => typeof x[1] === 'string'));

export function validasi<S extends z.ZodObject>(skema: S, isian: Isian) {
  const lengkap = Object.fromEntries(Object.keys(skema.shape).map((k) => [k, isian[k] ?? '']));
  const hasil = skema.safeParse(lengkap);
  if (hasil.success) return { data: hasil.data as z.infer<S>, galat: null };
  const galat: Galat = {};
  for (const i of hasil.error.issues) galat[String(i.path[0])] ??= i.message;
  return { data: null, galat };
}

// --- potongan skema ---
export const teks = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter.`);
export const teksWajib = (maks: number) => teks(maks).min(1, 'Wajib diisi.');
/** String kosong disimpan sebagai null = "Belum diisi". */
export const teksAtauNull = (maks: number) => teks(maks).transform((s) => s || null);
export const daftarBaris = (maks: number) =>
  teks(4000)
    .transform((s) => s.split('\n').map((x) => x.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(200, 'Tiap baris maksimal 200 karakter.')).max(maks, `Maksimal ${maks} baris.`));
export const urutan = z.coerce.number('Tulis angka.').int('Tulis angka bulat.').min(0, 'Minimal 0.').max(9999, 'Maksimal 9999.');
export const centang = z.string().transform((s) => s === 'ya');
export const slug = teks(100).regex(/^$|^[a-z0-9]+(-[a-z0-9]+)*$/, 'Hanya huruf kecil, angka, dan tanda hubung.');

export const buatSlug = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '');

// --- dasar hukum ---
const polaHukum =
  /\b(UU|undang-undang|perpu|permen\w*|kepmen\w*|kepdirjen|peraturan (menteri|pemerintah|presiden|direktur)|(PP|perpres) (no|nomor)|pasal \d+)\b/i;
export const menyebutHukum = (...isi: (string | null | undefined)[]) => isi.some((s) => s && polaHukum.test(s));
export const tanpaHukum = (s: string) => !menyebutHukum(s);
export const PESAN_HUKUM = 'Bagian ini menyebut peraturan. Pindahkan ke kolom Dasar hukum supaya ditinjau Ahli K3 dulu.';

interface Tinjauan {
  legalReviewedBy: string | null;
  legalReviewedAt: Date | null;
}
/**
 * Isi yang berubah setelah ditinjau harus ditinjau ulang, walau kotaknya masih tercentang
 * dari peninjauan sebelumnya.
 */
export function tentukanTinjauan(
  lama: Tinjauan | null,
  berubah: boolean,
  centang: boolean,
  peninjau: string,
): Tinjauan {
  const sudah = Boolean(lama?.legalReviewedAt);
  if (!centang || !peninjau || (sudah && berubah)) return { legalReviewedBy: null, legalReviewedAt: null };
  return { legalReviewedBy: peninjau, legalReviewedAt: sudah ? lama!.legalReviewedAt : new Date() };
}

// --- daftar ---
/** tegas = perlu perhatian, garis = berjalan, muda = selesai atau tidak aktif. */
export type WarnaLencana = 'tegas' | 'garis' | 'muda';
export interface Baris {
  href: string;
  judul: string;
  ket?: string | null;
  gambar?: string | null;
  lencana?: { teks: string; warna?: WarnaLencana }[];
  arsip?: boolean;
}

/** Lencana posisi tampil dan angka urutan. `i` adalah posisi di daftar yang sudah diurutkan. */
export const lencanaUrutan = (daftar: { archivedAt: Date | null; sort: number }[], i: number): Baris['lencana'] => {
  const angka = { teks: `Urutan ${daftar[i].sort}` };
  if (daftar[i].archivedAt) return [angka];
  return [{ teks: `Tampil ke-${daftar.slice(0, i + 1).filter((b) => !b.archivedAt).length}`, warna: 'garis' }, angka];
};

// --- arsip ---
type TabelKelola =
  | typeof services
  | typeof equipment
  | typeof clients
  | typeof industries
  | typeof quoteRequests
  | typeof gallery
  | typeof faqs
  | typeof articles;

/** Hapus = arsip. Tidak ada penghapusan permanen di admin. */
export const ubahArsip = (db: Db, tabel: TabelKelola, id: number, email: string, arsip: boolean) =>
  db
    .update(tabel as typeof faqs)
    .set({ archivedAt: arsip ? new Date() : null, updatedBy: email })
    .where(eq((tabel as typeof faqs).id, id));

export const idDari = (param: string | undefined) => (/^[1-9]\d{0,9}$/.test(param ?? '') ? Number(param) : null);

/** Kunci pada ?pesan=…; teks bebas dari URL tidak pernah ditampilkan. */
export const pesanAdmin: Record<string, string> = {
  tersimpan: 'Perubahan tersimpan.',
  dibuat: 'Data baru tersimpan.',
  arsip: 'Sudah diarsipkan dan hilang dari situs. Anda bisa memulihkannya kapan saja.',
  pulih: 'Sudah dipulihkan.',
  tinjau: 'Tersimpan, tetapi dasar hukumnya belum tampil di situs sampai ditinjau Ahli K3.',
  draf: 'Tersimpan sebagai draf. Artikel menyebut dasar hukum, jadi perlu ditinjau Ahli K3 sebelum terbit.',
};
