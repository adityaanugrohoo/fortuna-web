import type { APIRoute } from 'astro';
import { bacaSaringan, eksporCsv } from '../../../lib/admin/penawaran';
import { hariIni } from '../../../lib/kontak';
import { db } from '../../../lib/situs';

export const GET: APIRoute = async ({ url }) =>
  new Response(await eksporCsv(db(), bacaSaringan(url.searchParams)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="penawaran-${hariIni()}.csv"`,
    },
  });
