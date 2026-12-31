import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import konfigurasi from '../../astro.config.mjs';

const asal = konfigurasi.site!;

const aturan = readFileSync('public/_redirects', 'utf8')
  .split('\n')
  .filter((b) => b.startsWith('/'))
  .map((b) => b.trim().split(' '));

test('URL website lama dialihkan 301 langsung ke halaman yang ada', async ({ request }) => {
  const wajib = {
    '/about/': '/tentang',
    '/contact/': '/kontak',
    '/jasa-pembuatan-silo-pesawat-angkat-dan-pesawat-angkut/': '/layanan/pesawat-angkat-angkut',
    '/jasa-pembuatan-silo-pesawat-tenaga-dan-produksi/': '/layanan/pesawat-tenaga-produksi',
    '/uji-riksa-instalasi-listrik/': '/layanan/instalasi-listrik',
    '/uji-riksa-instalasi-listrik-bangunan/': '/layanan/instalasi-listrik',
    '/uji-riksa-instalasi-listrik-industri/': '/layanan/instalasi-listrik',
    '/jasa-riksa-uji-penyalur-petir-elektrostatis/': '/layanan/penyalur-petir',
    '/jasa-riksa-uji-penyalur-petir-konvensional/': '/layanan/penyalur-petir',
    '/silo-penggerak-mula/': '/layanan/pesawat-tenaga-produksi',
  };
  const peta = Object.fromEntries(aturan.map(([dari, ke]) => [dari, ke]));
  for (const [dari, ke] of Object.entries(wajib)) expect(peta[dari], dari).toBe(ke);
  // Batas Cloudflare: 2.000 aturan statis dan 100 dinamis.
  expect(aturan.filter(([d]) => !d.includes('*')).length).toBeLessThan(2000);

  for (const tujuan of new Set(aturan.map(([, ke]) => ke)))
    expect((await request.get(tujuan, { maxRedirects: 0 })).status(), tujuan).toBe(200);
  await Promise.all(
    aturan.map(async ([dari, ke]) => {
      const r = await request.get(dari.replace('*', 'contoh/'), { maxRedirects: 0 });
      expect([r.status(), r.headers().location], dari).toEqual([301, ke]);
    }),
  );
});

test('sitemap dan robots.txt', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const url = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]));
  expect(url.length).toBeGreaterThanOrEqual(9);
  for (const u of url) {
    expect(u.origin).toBe(asal);
    const html = await (await request.get(u.pathname, { maxRedirects: 0 })).text();
    expect(html, u.pathname).toContain(`<link rel="canonical" href="${u.href}"`);
  }
  expect(xml).not.toMatch(/admin|galeri|\/artikel/);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /admin');
  expect(robots).toContain(`Sitemap: ${asal}/sitemap.xml`);
});

test('Open Graph, nama situs, dan LocalBusiness', async ({ page, request }) => {
  await page.goto('/');
  const meta = (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
  expect(await meta('og:title')).toBe(await page.title());
  const gambar = new URL((await meta('og:image'))!);
  expect((await request.get(gambar.pathname)).headers()['content-type']).toBe('image/png');
  const { '@graph': data } = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  const cari = (jenis: string) => data.find((d: { '@type': string }) => d['@type'] === jenis);
  expect(cari('WebSite'), 'nama situs di Google').toMatchObject({
    name: 'PT. Fortuna Prima Insani',
    alternateName: 'Fortuna Prima Insani',
    url: `${asal}/`,
  });
  const skema = cari('LocalBusiness');
  expect(skema).toMatchObject({
    '@type': 'LocalBusiness',
    telephone: '+6289620182808',
    address: { postalCode: '17144', addressCountry: 'ID' },
  });
  expect(skema, 'data yang belum diisi tidak dikarang').not.toHaveProperty('foundingDate');
});
