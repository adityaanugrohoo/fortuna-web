import { and, count, desc, eq, isNotNull, isNull, like, or, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../db';
import { quoteRequests as q, statusPenawaran, type AlatDiminta } from '../../db/schema';
import { formatWaktu, formatWhatsapp } from '../kontak';

export type StatusPenawaran = (typeof statusPenawaran)[number];
export const labelStatus: Record<StatusPenawaran, string> = {
  baru: 'Baru',
  dihubungi: 'Dihubungi',
  selesai: 'Selesai',
};
export const PER_HALAMAN = 25;
// Batas ini menjaga waktu CPU paket gratis.
export const BATAS_EKSPOR = 1000;

/** Baris tanpa daftar ditulis oleh versi lama yang hanya mengenal satu jenis alat. */
export const daftarAlat = (p: { items: AlatDiminta[]; equipment: string; units: number }): AlatDiminta[] =>
  p.items.length ? p.items : [{ alat: p.equipment, unit: p.units }];
export const tulisAlat = (p: Parameters<typeof daftarAlat>[0]) =>
  daftarAlat(p)
    .map((a) => `${a.alat} (${a.unit} unit)`)
    .join(', ');

export function bacaSaringan(params: URLSearchParams) {
  const status = statusPenawaran.find((s) => s === params.get('status')) ?? null;
  return {
    cari: (params.get('cari') ?? '').trim().slice(0, 100),
    status,
    arsip: params.get('arsip') === '1',
  };
}
export type Saringan = ReturnType<typeof bacaSaringan>;

export function keQuery({ cari, status, arsip }: Saringan, tambahan: Record<string, string> = {}) {
  const p = new URLSearchParams(tambahan);
  if (cari) p.set('cari', cari);
  if (status) p.set('status', status);
  if (arsip) p.set('arsip', '1');
  return p.size ? `?${p}` : '';
}

function syarat({ cari, status, arsip }: Saringan) {
  const s: (SQL | undefined)[] = [arsip ? isNotNull(q.archivedAt) : isNull(q.archivedAt)];
  if (status) s.push(eq(q.status, status));
  if (cari) {
    const pola = `%${cari.replace(/[\\%_]/g, '\\$&')}%`;
    const isi = (kolom: typeof q.name | typeof q.company | typeof q.city | typeof q.equipment) =>
      sql`${kolom} LIKE ${pola} ESCAPE '\\'`;
    const angka = cari.replace(/\D/g, '').replace(/^0/, '62');
    s.push(
      or(
        isi(q.name),
        isi(q.company),
        isi(q.city),
        isi(q.equipment),
        angka.length >= 4 ? like(q.whatsapp, `%${angka}%`) : undefined,
      ),
    );
  }
  return and(...s);
}

export async function daftarPenawaran(db: Db, saringan: Saringan, halaman: number) {
  const di = syarat(saringan);
  const [baris, [{ total }]] = await db.batch([
    db
      .select()
      .from(q)
      .where(di)
      .orderBy(desc(q.createdAt), desc(q.id))
      .limit(PER_HALAMAN)
      .offset((halaman - 1) * PER_HALAMAN),
    db.select({ total: count() }).from(q).where(di),
  ]);
  return { baris, total, jumlahHalaman: Math.max(1, Math.ceil(total / PER_HALAMAN)) };
}

/**
 * Sel yang diawali = + - @ (juga versi lebar penuh), tab, atau enter bisa dijalankan sebagai
 * rumus oleh Excel. Tanda kutip tunggal di depan membuatnya dibaca sebagai teks.
 */
export function selCsv(nilai: string | number | null | undefined) {
  let s = String(nilai ?? '');
  if (/^[\s\u200b\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20|]/.test(s) || /^[\t\r\n]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
}

const kolomCsv = ['ID', 'Masuk', 'Status', 'Nama', 'Perusahaan', 'WhatsApp', 'Alat', 'Total unit', 'Kota', 'Catatan', 'Catatan admin', 'Persetujuan privasi'];

/** Titik koma dan BOM: langsung terbagi per kolom di Excel berbahasa Indonesia. */
export async function eksporCsv(db: Db, saringan: Saringan) {
  const baris = await db
    .select()
    .from(q)
    .where(syarat(saringan))
    .orderBy(desc(q.createdAt), desc(q.id))
    .limit(BATAS_EKSPOR);
  const isi = baris.map((r) => [
    r.id,
    formatWaktu(r.createdAt),
    labelStatus[r.status],
    r.name,
    r.company,
    formatWhatsapp(r.whatsapp),
    tulisAlat(r),
    r.units,
    r.city,
    r.notes,
    r.adminNotes,
    formatWaktu(r.consentAt),
  ]);
  return '\ufeff' + [kolomCsv, ...isi].map((b) => b.map(selCsv).join(';')).join('\r\n') + '\r\n';
}
