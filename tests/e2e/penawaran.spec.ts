import { globSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, test, type Page } from '@playwright/test';

/** Membaca D1 khusus tes langsung dari berkasnya. */
function cariDiD1(nama: string) {
  for (const f of globSync('.wrangler/e2e/v3/d1/**/*.sqlite')) {
    const db = new DatabaseSync(f, { readOnly: true });
    try {
      return db.prepare('SELECT * FROM quote_requests WHERE name = ?').all(nama);
    } catch {
      // berkas metadata miniflare, bukan database aplikasi
    } finally {
      db.close();
    }
  }
  throw new Error('D1 tes tidak ditemukan');
}

/** Tiap tes memakai IP sendiri supaya batas kiriman tidak saling memengaruhi. */
const pakaiIp = (page: Page, ip: string) =>
  page.route('**/kontak', (r) => r.continue({ headers: { ...r.request().headers(), 'cf-connecting-ip': ip } }));

async function isi(page: Page, nama: string) {
  await page.getByLabel('Nama', { exact: true }).fill(nama);
  await page.getByLabel('Nomor WhatsApp').fill('0812 3456 7890');
  await page.getByLabel('Kota atau kabupaten').fill('Karawang');
  await page.getByLabel(/Saya setuju/).check();
}
const tungguTurnstile = (page: Page) =>
  expect(page.locator('[name=cf-turnstile-response]')).toHaveValue(/.+/, { timeout: 20_000 });

test('dari pilih alat sampai tersimpan, lalu WhatsApp terbuka di tab baru', async ({ page, context }) => {
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'WhatsApp tiruan' }));
  const nama = 'Uji <img src=x onerror=alert(1)> & Co';
  await pakaiIp(page, '192.0.2.1');
  await page.goto('/');
  await page.getByRole('button', { name: 'Tambah Forklift' }).click({ clickCount: 3 });
  await page.getByRole('button', { name: 'Tambah Tower crane' }).click();
  await isi(page, nama);
  await tungguTurnstile(page);
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Kirim permintaan' }).click(),
  ]);

  await expect(page.getByRole('heading', { name: 'Permintaan Anda sudah kami terima' })).toBeVisible();
  await expect(page.locator('#hasil')).toBeFocused();
  await expect(page.locator('#hasil img')).toHaveCount(0);
  const tautan = (await page.getByRole('link', { name: 'Buka WhatsApp' }).getAttribute('href'))!;
  await expect(tab).toHaveURL(tautan);
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  const wa = new URL(tautan);
  expect(wa.origin + wa.pathname).toBe('https://wa.me/6289620182808');
  expect(wa.searchParams.get('text')).toContain(`Nama: ${nama}\nAlat:\n- Forklift: 3 unit\n- Tower crane: 1 unit\nLokasi: Karawang`);
  const [baris] = cariDiD1(nama) as Record<string, string>[];
  expect(baris).toMatchObject({ whatsapp: '6281234567890', equipment: 'Forklift, Tower crane', units: 4, status: 'baru' });
  expect(JSON.parse(baris.items)).toEqual([{ alat: 'Forklift', unit: 3 }, { alat: 'Tower crane', unit: 1 }]);
});

test('server menolak isian salah, menampilkan pesan, dan menjaga isian lain', async ({ page, context }) => {
  await pakaiIp(page, '192.0.2.2');
  await page.goto('/kontak');
  await isi(page, 'Uji Salah');
  await page.getByRole('button', { name: 'Kirim permintaan' }).click();
  await expect(page.getByText('Pilih minimal satu alat dulu.'), 'tanpa alat tidak terkirim').toBeVisible();
  await page.getByRole('button', { name: 'Tambah Gondola' }).click();
  await page.getByRole('button', { name: 'Tambah Motor diesel dan genset' }).click();
  await page.getByLabel('Nomor WhatsApp').fill('123');
  await tungguTurnstile(page);
  await page.getByRole('button', { name: 'Kirim permintaan' }).click();
  await expect(page.getByRole('alert')).toContainText('Periksa lagi isian Anda');
  await expect.poll(() => context.pages().length, 'tab WhatsApp ditutup lagi').toBe(1);
  await expect(page.getByLabel('Nomor WhatsApp')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.dipilih li')).toHaveText([/Gondola\s*1 unit/, /Motor diesel dan genset\s*1 unit/]);
  await expect(page.getByRole('spinbutton', { name: 'Gondola' })).toHaveValue('1');
  await expect(page.getByLabel('Nama', { exact: true })).toHaveValue('Uji Salah');
  expect(cariDiD1('Uji Salah')).toEqual([]);
});

const formulir = (nama: string) => ({
  nama,
  perusahaan: '',
  whatsapp: '081234567890',
  'unit:Forklift': '1',
  kota: 'Bekasi',
  catatan: '',
  setuju: 'ya',
});
const asal = { origin: 'http://localhost:4321' };

test('tanpa token Turnstile ditolak', async ({ request }) => {
  const r = await request.post('/kontak', {
    headers: { ...asal, 'cf-connecting-ip': '192.0.2.3' },
    form: formulir('Uji Robot'),
  });
  expect(r.status()).toBe(403);
  expect(await r.text()).toContain('Verifikasi keamanan belum berhasil');
  expect(r.headers()['cache-control']).toContain('no-store');
  expect(cariDiD1('Uji Robot')).toEqual([]);
});

test('kiriman dari situs lain dan kiriman raksasa ditolak', async ({ request }) => {
  const lain = await request.post('/kontak', { headers: { origin: 'https://jahat.example' }, form: formulir('Uji CSRF') });
  expect(lain.status()).toBe(403);
  expect(await lain.text()).not.toContain('Verifikasi keamanan');
  const besar = await request.post('/kontak', { headers: asal, form: { ...formulir('x'), catatan: 'x'.repeat(30_000) } });
  expect(besar.status()).toBe(413);
});

test('kiriman keenam dalam satu menit dibatasi', async ({ request }) => {
  // Hitungan direset tiap pergantian menit. Jangan mulai bila keenam kiriman bisa melewatinya.
  const sisa = 60_000 - (Date.now() % 60_000);
  if (sisa < 10_000) await new Promise((r) => setTimeout(r, sisa + 200));
  const status = [];
  for (let i = 0; i < 6; i++)
    status.push(
      (await request.post('/kontak', { headers: { ...asal, 'cf-connecting-ip': '192.0.2.4' }, form: formulir('Uji Batas') })).status(),
    );
  expect(status).toEqual([403, 403, 403, 403, 403, 429]);
});
