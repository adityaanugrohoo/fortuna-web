import { expect, test } from '@playwright/test';

const halaman = [
  '/',
  '/layanan',
  '/layanan/pesawat-angkat-angkut',
  '/layanan/pesawat-tenaga-produksi',
  '/layanan/instalasi-listrik',
  '/layanan/penyalur-petir',
  '/tentang',
  '/galeri',
  '/artikel',
  '/kontak',
  '/kebijakan-privasi',
];

test('semua halaman: status 200, satu H1, title dan description unik', async ({ page }) => {
  const judul = new Set<string>();
  const deskripsi = new Set<string>();
  for (const url of halaman) {
    const respons = await page.goto(url);
    expect(respons?.status(), url).toBe(200);
    await expect(page.locator('h1'), url).toHaveCount(1);
    judul.add(await page.title());
    deskripsi.add((await page.locator('meta[name=description]').getAttribute('content'))!);
  }
  expect(judul.size).toBe(halaman.length);
  expect(deskripsi.size).toBe(halaman.length);
});

test('semua tautan internal mengarah ke halaman yang ada', async ({ page, request }) => {
  const tautan = new Set<string>();
  for (const url of halaman) {
    await page.goto(url);
    for (const h of await page.locator('a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!)))
      tautan.add(h.split('#')[0]);
    for (const h of await page.locator('a[href^="#"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!)))
      await expect(page.locator(h), `${url} ${h}`).toHaveCount(1);
  }
  for (const t of tautan) expect((await request.get(t)).status(), t).toBe(200);
});

for (const lebar of [360, 768, 1440]) {
  test(`tidak meluber di ${lebar}px`, async ({ page }) => {
    await page.setViewportSize({ width: lebar, height: 800 });
    for (const url of [...halaman, '/tidak-ada']) {
      await page.goto(url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(lebar);
    }
  });
}

test('header tetap terlihat saat digulir dan tidak menutupi bagian yang dituju', async ({ page }) => {
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#alur');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
    await expect(page.locator('header')).toBeInViewport({ ratio: 1 });
    const [bawah, atas] = await page.evaluate(() =>
      [document.querySelector('header')!.getBoundingClientRect().bottom, document.querySelector('#alur h2')!.getBoundingClientRect().top]);
    expect(atas).toBeGreaterThan(bawah);
  }
});

test('konsultasi gratis membuka WhatsApp di tab baru dengan pesan terisi', async ({ page, context }) => {
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'WhatsApp tiruan' }));
  await page.goto('/');
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('link', { name: 'Konsultasi K3 Gratis' }).click(),
  ]);
  await tab.waitForURL('https://wa.me/**');
  const wa = new URL(tab.url());
  expect(wa.pathname).toBe('/6289620182808');
  expect(wa.searchParams.get('text')).toBe('Halo Admin Fortuna Prima Insani, saya ingin konsultasi riksa uji K3.');
});

test('ikon chat: tulisan muncul saat disorot, WhatsApp terbuka di tab baru', async ({ page, context }) => {
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'WhatsApp tiruan' }));
  await page.goto('/tentang');
  const ikon = page.getByRole('link', { name: 'Butuh bantuan? Chat konsultan K3' });
  await expect(ikon).toBeInViewport({ ratio: 1 });
  await expect(ikon.getByText('Chat konsultan K3')).toBeHidden();
  await ikon.hover();
  await expect(ikon.getByText('Chat konsultan K3')).toBeVisible();
  const tujuan = await page.getByRole('link', { name: 'Konsultasi K3 Gratis' }).getAttribute('href');
  const [tab] = await Promise.all([context.waitForEvent('page'), ikon.click()]);
  await expect(tab).toHaveURL(tujuan!);
});

test('tombol konsultasi gratis ada satu di setiap halaman', async ({ page }) => {
  for (const url of [...halaman, '/tidak-ada']) {
    await page.goto(url);
    const tombol = page.getByRole('link', { name: 'Konsultasi K3 Gratis' });
    await expect(tombol, url).toHaveCount(1);
    await expect(tombol, url).toHaveAttribute('href', /^https:\/\/wa\.me\/62\d+\?text=Halo/);
  }
});

test('data perusahaan hanya ada di footer, jumlah klien di bagian klien', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#klien')).toContainText('40+');
  await expect(page.locator('footer')).toContainText('PT. Fortuna Prima Insani');
  await expect(page.locator('footer')).toContainText('Jalan Emas No. 3');
  await expect(page.locator('main')).not.toContainText('Jalan Emas No. 3');
});

test('beranda memuat bagian konsultasi tanpa klaim izin', async ({ page }) => {
  await page.goto('/');
  const bagian = page.locator('#konsultasi');
  await expect(bagian.getByRole('heading', { name: 'Konsultasi K3 gratis sebelum riksa uji' })).toBeVisible();
  await expect(bagian.getByRole('link', { name: 'Tanya lewat WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/62\d+\?text=/);
  await expect(bagian).not.toContainText(/resmi|berizin|ditunjuk|PJK3/i);
});

test('kontak tampil rapi di kebijakan privasi', async ({ page }) => {
  await page.goto('/kebijakan-privasi');
  await expect(page.locator('main')).toContainText('lewat sales@fortunaprimainsani.com atau WhatsApp 0896 2018 2808.');
});

test('data yang belum ada tidak tampil di publik', async ({ page }) => {
  for (const url of halaman) {
    await page.goto(url);
    await expect(page.locator('body'), url).not.toContainText(/Belum diisi|Nomor SK|NIB|Tahun berdiri|Permenaker/);
  }
});

test('pemilih alat: mulai kosong, cari, saring, dan atur jumlah dengan keyboard', async ({ page }) => {
  await page.goto('/');
  const daftar = page.locator('.alat li:visible');
  await expect(page.getByText('Belum ada alat.')).toBeVisible();
  await expect(page.locator('.dipilih li')).toHaveCount(0);
  await expect(daftar).toHaveCount(23);

  await page.getByRole('button', { name: 'Tambah Mobile crane' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Tambah Penyalur petir konvensional' }).click();
  await expect(page.locator('.dipilih li')).toHaveText([/Mobile crane\s*2 unit/, /Penyalur petir konvensional\s*1 unit/]);

  await expect(page.locator('.dipilih li').first(), 'nama dan jumlah tidak menempel').toHaveCSS('display', 'flex');

  await page.getByRole('button', { name: 'Penyalur petir', exact: true }).click();
  await expect(daftar).toHaveCount(3);
  await page.getByLabel('Cari alat').fill('ELEKTRO');
  await expect(daftar.locator('label')).toHaveText(['Penyalur petir elektrostatis', 'Alat lainnya']);
  await page.getByLabel('Cari alat').fill('kapal selam');
  await expect(page.getByText('Alat itu belum ada di daftar.')).toBeVisible();
  await page.getByLabel('Cari alat').fill('');
  await page.getByRole('button', { name: 'Semua', exact: true }).click();
  await expect(daftar).toHaveCount(23);

  await page.getByRole('button', { name: 'Kurangi Penyalur petir konvensional' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Tambah Penyalur petir konvensional' }), 'fokus tidak lepas').toBeFocused();
  await page.getByRole('spinbutton', { name: 'Mobile crane' }).fill('12');
  await expect(page.locator('.dipilih li')).toHaveText([/Mobile crane\s*12 unit/]);
});

test('halaman layanan langsung menyaring alatnya', async ({ page }) => {
  await page.goto('/layanan/instalasi-listrik');
  await expect(page.locator('.alat li:visible')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Instalasi listrik', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('pilih alat tetap berfungsi', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: 'Forklift' }).fill('2');
    await expect(page.getByRole('spinbutton', { name: 'Forklift' })).toHaveValue('2');
    await expect(page.getByRole('button', { name: 'Tambah Forklift' })).toBeHidden();
  });
});

test('404 memakai status dan noindex yang benar', async ({ page }) => {
  for (const url of ['/tidak-ada', '/layanan/tidak-ada', '/artikel/tidak-ada']) {
    expect((await page.goto(url))?.status(), url).toBe(404);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('h1')).toHaveText('Halaman tidak ditemukan');
  }
  expect((await page.request.get('/media/tidak-ada')).status()).toBe(404);
});

test('menu HP bisa dibuka dengan keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Langsung ke isi' })).toBeFocused();
  await page.getByText('Menu', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Layanan' })).toBeVisible();
});

test('tidak ada permintaan ke luar dan tidak ada galat di konsol', async ({ page }) => {
  const masalah: string[] = [];
  page.on('request', (r) => new URL(r.url()).hostname !== 'localhost' && masalah.push(r.url()));
  page.on('console', (m) => m.type() === 'error' && masalah.push(m.text()));
  page.on('pageerror', (e) => masalah.push(e.message));
  for (const url of halaman) await page.goto(url);
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('600 40px "Hanken Grotesk"')))).toBe(true);
  expect(masalah).toEqual([]);
});
