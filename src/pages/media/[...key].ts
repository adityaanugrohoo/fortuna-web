import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';

const jenis = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Menyajikan gambar R2. Kunci bersifat acak dan isinya tidak pernah berubah. */
export const GET: APIRoute = async ({ params }) => {
  const berkas = await env.BUCKET.get(params.key!);
  const tipe = berkas?.httpMetadata?.contentType ?? '';
  if (!berkas || !jenis.has(tipe)) return new Response('Tidak ditemukan', { status: 404 });
  return new Response(berkas.body, {
    headers: {
      'Content-Type': tipe,
      'Content-Length': String(berkas.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: berkas.httpEtag,
    },
  });
};
