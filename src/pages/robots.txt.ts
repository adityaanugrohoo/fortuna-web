import type { APIRoute } from 'astro';

// Bukan berkas statis supaya domain cukup diatur di astro.config.mjs.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`);
