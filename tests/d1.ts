import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { buatDb } from '../src/db';

/** D1 dan R2 sementara dengan semua migrasi terpasang. Tidak menyentuh .wrangler/. */
export async function siapkanLokal() {
  const proxy = await getPlatformProxy<Env>({ persist: false });
  const berkas = readdirSync('drizzle').filter((f) => f.endsWith('.sql')).sort();
  for (const f of berkas) {
    const perintah = readFileSync(`drizzle/${f}`, 'utf8').split('--> statement-breakpoint');
    await proxy.env.DB.batch(perintah.map((p) => proxy.env.DB.prepare(p)));
  }
  return { env: proxy.env, db: buatDb(proxy.env.DB), tutup: () => proxy.dispose() };
}
