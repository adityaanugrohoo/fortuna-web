import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db';
import { articles, gallery, services, settings } from '../db/schema';

/** Dipakai bila D1 gagal, supaya pengunjung tetap bisa menghubungi perusahaan. */
export const kontakCadangan = {
  companyName: 'PT. Fortuna Prima Insani',
  whatsapp: '6289620182808',
  phone: '(021) 56924109',
  email: 'sales@fortunaprimainsani.com',
  street: null,
  city: null,
  region: null,
  postalCode: null,
};

const layananTampil = and(eq(services.published, true), isNull(services.archivedAt));

/** Data yang dibutuhkan header dan footer di setiap halaman. */
export async function ambilSitus(db: Db) {
  try {
    const [[pengaturan], layanan, galeri, artikel] = await db.batch([
      db.select().from(settings).limit(1),
      db
        .select({ slug: services.slug, name: services.name })
        .from(services)
        .where(layananTampil)
        .orderBy(asc(services.sort)),
      db.select({ id: gallery.id }).from(gallery).where(isNull(gallery.archivedAt)).limit(1),
      db
        .select({ id: articles.id })
        .from(articles)
        .where(and(eq(articles.status, 'terbit'), isNull(articles.archivedAt)))
        .limit(1),
    ]);
    return {
      kontak: pengaturan ?? kontakCadangan,
      layanan,
      adaGaleri: galeri.length > 0,
      adaArtikel: artikel.length > 0,
    };
  } catch (error) {
    console.error('Gagal membaca data situs dari D1', error);
    return { kontak: kontakCadangan, layanan: [], adaGaleri: false, adaArtikel: false };
  }
}
export type Situs = Awaited<ReturnType<typeof ambilSitus>>;
