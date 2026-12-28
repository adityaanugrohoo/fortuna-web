import { env } from 'cloudflare:workers';

/**
 * Login tiruan untuk `astro dev`. Berkas ini hanya dipanggil di balik `import.meta.env.DEV`,
 * jadi tidak ikut ke hasil build produksi (diperiksa oleh tests/e2e/akses.spec.ts).
 */
export const loginTiruan = (url: URL): string | null =>
  ['localhost', '127.0.0.1'].includes(url.hostname) ? env.DEV_ADMIN_EMAIL || null : null;
