import { globSync, readFileSync } from 'node:fs';
import { SignJWT, generateKeyPair } from 'jose';
import { expect, test } from '@playwright/test';

/** Semua rute admin diambil dari berkasnya, jadi halaman baru otomatis ikut diuji. */
const rute = globSync('src/pages/{admin,api/admin}/**/*.{astro,ts}').map((f) =>
  f
    .replaceAll('\\', '/')
    .replace(/^src\/pages/, '')
    .replace(/\.(astro|ts)$/, '')
    .replace(/\/index$/, '')
    .replace('[id]', '1'),
);
const lain = ['/admin/tidak-ada', '/api/admin/tidak-ada', '/Admin', '/%61dmin', '/%61dmin/klien', '/admin/'];

test('tanpa login atau dengan token palsu, semua rute admin ditolak', async ({ request }) => {
  expect(rute.length).toBeGreaterThan(8);
  const { privateKey } = await generateKeyPair('RS256');
  const palsu = await new SignJWT({ email: 'admin@localhost' })
    .setProtectedHeader({ alg: 'RS256', kid: 'x' })
    .setIssuer('https://contoh.cloudflareaccess.com')
    .setAudience('x')
    .setSubject('x')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey);
  const tajuk: Record<string, string>[] = [
    {},
    { 'cf-access-jwt-assertion': palsu },
    { 'cf-access-jwt-assertion': 'x', 'cf-access-authenticated-user-email': 'admin@localhost' },
    { cookie: `CF_Authorization=${palsu}` },
  ];
  for (const r of [...rute, ...lain])
    for (const headers of tajuk)
      for (const method of ['GET', 'POST']) {
        const res = await request.fetch(r, {
          method,
          headers: { ...headers, origin: 'http://localhost:4321' },
          maxRedirects: 0,
          ...(method === 'POST' && { form: { aksi: 'arsipkan' } }),
        });
        // Penulisan yang tidak cocok dengan rute mana pun boleh juga berakhir 404 atau dialihkan.
        expect([403, ...(lain.includes(r) ? [301, 308, 404] : [])], `${method} ${r}`).toContain(res.status());
        expect(await res.text()).not.toContain('Masuk sebagai');
      }
  const res = await request.get('/admin');
  expect(res.headers()['x-robots-tag']).toContain('noindex');
  expect(res.headers()['cache-control']).toContain('no-store');
});

test('login tiruan tidak ikut ke hasil build produksi', () => {
  const berkas = globSync('dist/server/**/*.{js,mjs}');
  expect(berkas.length).toBeGreaterThan(3);
  const isi = berkas.map((f) => readFileSync(f, 'utf8')).join('\n');
  expect(isi).toContain('cf-access-jwt-assertion');
  expect(isi).not.toMatch(/DEV_ADMIN_EMAIL|loginTiruan/);
  const wrangler = JSON.parse(readFileSync('dist/server/wrangler.json', 'utf8'));
  expect(wrangler).toMatchObject({ workers_dev: false, preview_urls: false });
});
