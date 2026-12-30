import { and, asc, desc, eq, getTableColumns, isNotNull, isNull, or } from 'drizzle-orm';
import type { Db } from '../db';
import { articles, clients, equipment, faqs, gallery, industries, services, settings } from '../db/schema';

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

// Satu-satunya tempat yang menentukan apa yang boleh dilihat publik.
const layananTampil = and(eq(services.published, true), isNull(services.archivedAt));
const artikelTampil = and(
  eq(articles.status, 'terbit'),
  isNull(articles.archivedAt),
  or(eq(articles.mentionsLaw, false), isNotNull(articles.legalReviewedAt)),
);

const pilihLayanan = {
  id: services.id,
  slug: services.slug,
  name: services.name,
  summary: services.summary,
  items: services.items,
};
const pilihKartuArtikel = {
  slug: articles.slug,
  title: articles.title,
  excerpt: articles.excerpt,
  publishedAt: articles.publishedAt,
};

/** Data yang dibutuhkan header dan footer di setiap halaman. */
export async function ambilSitus(db: Db) {
  try {
    const [[pengaturan], layanan, galeri, artikel, tanya, usaha, alat] = await db.batch([
      db.select().from(settings).limit(1),
      db
        .select({ id: services.id, slug: services.slug, name: services.name, items: services.items })
        .from(services)
        .where(layananTampil)
        .orderBy(asc(services.sort)),
      db.select({ id: gallery.id }).from(gallery).where(isNull(gallery.archivedAt)).limit(1),
      db.select({ id: articles.id }).from(articles).where(artikelTampil).limit(1),
      db.select({ id: faqs.id }).from(faqs).where(isNull(faqs.archivedAt)).limit(1),
      db.select({ id: industries.id }).from(industries).where(isNull(industries.archivedAt)).limit(1),
      db
        .select({ serviceId: equipment.serviceId, name: equipment.name })
        .from(equipment)
        .where(isNull(equipment.archivedAt)),
    ]);
    return {
      kontak: pengaturan ?? kontakCadangan,
      profil: pengaturan ?? null,
      layanan,
      // Pilihan "Jenis alat" di form, dikelompokkan per layanan.
      pilihanAlat: layanan.map((l) => ({
        layanan: l.name,
        alat: [
          ...new Set([...l.items, ...alat.filter((a) => a.serviceId === l.id).map((a) => a.name)]),
        ],
      })),
      adaGaleri: galeri.length > 0,
      adaArtikel: artikel.length > 0,
      adaTanya: tanya.length > 0,
      adaUsaha: usaha.length > 0,
    };
  } catch (error) {
    console.error('Gagal membaca data situs dari D1', error);
    return {
      kontak: kontakCadangan,
      profil: null,
      layanan: [],
      pilihanAlat: [],
      adaGaleri: false,
      adaArtikel: false,
      adaTanya: false,
      adaUsaha: false,
    };
  }
}
export type Situs = Awaited<ReturnType<typeof ambilSitus>>;

export async function ambilBeranda(db: Db) {
  const [alat, layanan, klien, tanya, usaha, panduan] = await db.batch([
    db
      .select(getTableColumns(equipment))
      .from(equipment)
      .innerJoin(services, eq(equipment.serviceId, services.id))
      .where(and(isNull(equipment.archivedAt), layananTampil))
      .orderBy(asc(equipment.sort)),
    db.select(pilihLayanan).from(services).where(layananTampil).orderBy(asc(services.sort)),
    db.select().from(clients).where(isNull(clients.archivedAt)).orderBy(asc(clients.sort), asc(clients.name)),
    db.select().from(faqs).where(isNull(faqs.archivedAt)).orderBy(asc(faqs.sort)),
    db.select().from(industries).where(isNull(industries.archivedAt)).orderBy(asc(industries.sort), asc(industries.id)),
    db.select(pilihKartuArtikel).from(articles).where(artikelTampil).orderBy(desc(articles.publishedAt)).limit(3),
  ]);
  return { alat, layanan, klien, tanya, usaha, panduan };
}

export const ambilLayanan = (db: Db) =>
  db.select(pilihLayanan).from(services).where(layananTampil).orderBy(asc(services.sort));

export async function ambilDetailLayanan(db: Db, slug: string) {
  const [[layanan], alat] = await db.batch([
    db.select().from(services).where(and(eq(services.slug, slug), layananTampil)),
    db
      .select({ name: equipment.name, description: equipment.description, checklist: equipment.checklist })
      .from(equipment)
      .innerJoin(services, eq(equipment.serviceId, services.id))
      .where(and(eq(services.slug, slug), isNull(equipment.archivedAt)))
      .orderBy(asc(equipment.sort)),
  ]);
  if (!layanan) return null;
  // Dasar hukum tidak pernah keluar dari sini sebelum ditinjau Ahli K3.
  return { ...layanan, legalBasis: layanan.legalReviewedAt ? layanan.legalBasis : null, alat };
}

export const ambilGaleri = (db: Db) =>
  db.select().from(gallery).where(isNull(gallery.archivedAt)).orderBy(asc(gallery.sort), desc(gallery.id));

// ponytail: tanpa paginasi, tambahkan bila artikel mendekati 100.
export const ambilDaftarArtikel = (db: Db) =>
  db.select(pilihKartuArtikel).from(articles).where(artikelTampil).orderBy(desc(articles.publishedAt)).limit(100);

export const ambilArtikel = async (db: Db, slug: string) =>
  (await db.select().from(articles).where(and(eq(articles.slug, slug), artikelTampil)))[0] ?? null;

/** Halaman yang boleh diindeks. Galeri dan Artikel ikut hanya bila ada isinya. */
export async function ambilPetaSitus(db: Db): Promise<{ path: string; diubah?: Date }[]> {
  const [layanan, artikel, galeri] = await db.batch([
    db
      .select({ slug: services.slug, diubah: services.updatedAt })
      .from(services)
      .where(layananTampil)
      .orderBy(asc(services.sort)),
    db
      .select({ slug: articles.slug, diubah: articles.updatedAt })
      .from(articles)
      .where(artikelTampil)
      .orderBy(desc(articles.publishedAt)),
    db.select({ id: gallery.id }).from(gallery).where(isNull(gallery.archivedAt)).limit(1),
  ]);
  return [
    ...['/', '/layanan', '/tentang', '/kontak', '/kebijakan-privasi'].map((path) => ({ path })),
    ...(galeri.length ? [{ path: '/galeri' }] : []),
    ...(artikel.length ? [{ path: '/artikel' }] : []),
    ...layanan.map((l) => ({ path: `/layanan/${l.slug}`, diubah: l.diubah })),
    ...artikel.map((a) => ({ path: `/artikel/${a.slug}`, diubah: a.diubah })),
  ];
}
