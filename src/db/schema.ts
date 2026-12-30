import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const id = () => integer().primaryKey({ autoIncrement: true });
const waktu = () => integer({ mode: 'timestamp' });
const sekarang = sql`(unixepoch())`;

// Dimiliki semua data yang dikelola admin. Hapus = isi archivedAt.
const kelola = {
  createdAt: waktu().notNull().default(sekarang),
  updatedAt: waktu().notNull().default(sekarang).$onUpdate(() => new Date()),
  updatedBy: text(),
  archivedAt: waktu(),
};

// Dasar hukum hanya boleh terbit setelah kedua kolom ini terisi.
const tinjauanHukum = {
  legalReviewedBy: text(),
  legalReviewedAt: waktu(),
};

/** Selalu satu baris (id = 1). Kolom null berarti "Belum diisi". */
export const settings = sqliteTable(
  'settings',
  {
    id: integer().primaryKey().default(1),
    companyName: text().notNull(),
    whatsapp: text().notNull(), // format 62…
    phone: text(),
    email: text(),
    street: text(),
    city: text(),
    region: text(),
    postalCode: text(),
    skNumber: text(),
    skValidUntil: text(), // YYYY-MM-DD
    nib: text(),
    foundedYear: integer(),
    clientCount: integer(),
    vision: text(),
    missions: text({ mode: 'json' }).$type<string[]>(),
    updatedAt: kelola.updatedAt,
    updatedBy: kelola.updatedBy,
  },
  (t) => [check('settings_satu_baris', sql`${t.id} = 1`)],
);

export const services = sqliteTable('services', {
  id: id(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  summary: text().notNull(),
  items: text({ mode: 'json' }).$type<string[]>().notNull(), // jenis alat
  seoTitle: text(),
  seoDescription: text(),
  bodyMd: text(),
  bodyHtml: text(), // dibuat dari bodyMd saat disimpan, supaya hemat CPU
  legalBasis: text(),
  ...tinjauanHukum,
  published: integer({ mode: 'boolean' }).notNull().default(true),
  sort: integer().notNull().default(0),
  ...kelola,
});

/** Alat pada ilustrasi beranda. `key` cocok dengan data-k di SVG. */
export const equipment = sqliteTable('equipment', {
  id: id(),
  key: text().notNull().unique(),
  serviceId: integer().notNull().references(() => services.id),
  name: text().notNull(),
  description: text().notNull(),
  checklist: text({ mode: 'json' }).$type<string[]>().notNull(),
  sort: integer().notNull().default(0),
  ...kelola,
});

export const clients = sqliteTable('clients', {
  id: id(),
  name: text().notNull(),
  logoKey: text(),
  logoWidth: integer(),
  logoHeight: integer(),
  sort: integer().notNull().default(0),
  ...kelola,
});

/** Alat yang biasa diuji per bidang usaha, tampil di beranda. */
export const industries = sqliteTable('industries', {
  id: id(),
  name: text().notNull(),
  items: text({ mode: 'json' }).$type<string[]>().notNull(),
  sort: integer().notNull().default(0),
  ...kelola,
});

export const statusPenawaran = ['baru', 'dihubungi', 'selesai'] as const;

export interface AlatDiminta {
  alat: string;
  unit: number;
}

export const quoteRequests = sqliteTable(
  'quote_requests',
  {
    id: id(),
    name: text().notNull(),
    company: text(),
    whatsapp: text().notNull(),
    items: text({ mode: 'json' }).$type<AlatDiminta[]>().notNull().default([]),
    equipment: text().notNull(), // ringkasan nama alat, untuk pencarian
    units: integer().notNull(), // total unit
    city: text().notNull(),
    notes: text(),
    consentAt: waktu().notNull(),
    status: text({ enum: statusPenawaran }).notNull().default('baru'),
    adminNotes: text(),
    ...kelola,
  },
  (t) => [
    index('quote_requests_daftar').on(t.archivedAt, t.createdAt),
    index('quote_requests_status').on(t.status, t.createdAt),
  ],
);

export const gallery = sqliteTable('gallery', {
  id: id(),
  title: text().notNull(),
  alt: text().notNull(),
  imageKey: text().notNull(),
  imageWidth: integer().notNull(),
  imageHeight: integer().notNull(),
  sort: integer().notNull().default(0),
  ...kelola,
});

export const faqs = sqliteTable('faqs', {
  id: id(),
  question: text().notNull(),
  answer: text().notNull(),
  sort: integer().notNull().default(0),
  ...kelola,
});

export const articles = sqliteTable(
  'articles',
  {
    id: id(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    excerpt: text().notNull(),
    bodyMd: text().notNull(),
    bodyHtml: text().notNull(),
    coverKey: text(),
    coverAlt: text(),
    coverWidth: integer(),
    coverHeight: integer(),
    status: text({ enum: ['draf', 'terbit'] }).notNull().default('draf'),
    publishedAt: waktu(),
    mentionsLaw: integer({ mode: 'boolean' }).notNull().default(false),
    ...tinjauanHukum,
    ...kelola,
  },
  (t) => [index('articles_terbit').on(t.status, t.publishedAt)],
);
