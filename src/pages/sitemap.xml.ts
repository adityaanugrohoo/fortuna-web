import type { APIRoute } from 'astro';
import { ambilPetaSitus } from '../lib/konten';
import { db } from '../lib/situs';

export const GET: APIRoute = async ({ site }) => {
  const baris = (await ambilPetaSitus(db())).map(
    ({ path, diubah }) =>
      `<url><loc>${new URL(path, site)}</loc>${diubah ? `<lastmod>${diubah.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${baris.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
