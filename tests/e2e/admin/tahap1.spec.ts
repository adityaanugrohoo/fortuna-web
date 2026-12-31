import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const simpan = (page: Page) => page.getByRole('button', { name: 'Simpan', exact: true }).click();
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('penawaran: cari, ubah status, catatan, arsip, pulihkan, ekspor', async ({ page, request }) => {
  await page.goto('/kontak?alat=Forklift');
  await page.getByRole('button', { name: 'Tambah Tower crane' }).click({ clickCount: 2 });
  await page.getByLabel('Nama', { exact: true }).fill('=Uji Admin');
  await page.getByLabel('Nomor WhatsApp').fill('081234567890');
  await page.getByLabel('Kota atau kabupaten').fill('Karawang');
  await page.getByLabel(/Saya setuju/).check();
  await expect(page.locator('[name=cf-turnstile-response]')).toHaveValue(/.+/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Kirim permintaan' }).click();
  await expect(page.getByRole('heading', { name: 'Permintaan Anda sudah kami terima' })).toBeVisible();

  await page.goto('/admin/penawaran');
  await page.getByLabel(/Cari nama/).fill('uji admin');
  await page.getByRole('button', { name: 'Terapkan' }).click();
  await page.getByRole('link', { name: '=Uji Admin' }).click();
  await expect(page.locator('dd').filter({ hasText: 'Forklift: 1 unit' })).toContainText('Tower crane: 2 unit');
  await page.getByLabel('Dihubungi').check();
  await page.getByLabel('Catatan admin').fill('Sudah ditelepon');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Perubahan tersimpan.');
  await expect(page.getByLabel('Dihubungi')).toBeChecked();
  await expect(page.getByText(/oleh admin@localhost/)).toBeVisible();

  const csv = await request.get('/api/admin/penawaran.csv?status=dihubungi');
  expect(csv.headers()['content-disposition']).toContain('attachment');
  const isiCsv = await csv.text();
  expect(isiCsv).toContain(`"'=Uji Admin"`);
  expect(isiCsv).toContain('"Forklift (1 unit), Tower crane (2 unit)";"3"');

  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByRole('status')).toContainText('diarsipkan');
  await page.goto('/admin/penawaran');
  await expect(page.getByRole('link', { name: '=Uji Admin' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Lihat arsip' }).click();
  await page.getByRole('link', { name: '=Uji Admin' }).click();
  await page.getByRole('button', { name: 'Pulihkan dari arsip' }).click();
  await expect(page.getByRole('status')).toHaveText('Sudah dipulihkan.');
});

test('klien: unggah logo tampil di beranda, berkas palsu ditolak', async ({ page }) => {
  await page.goto('/admin/klien/baru');
  await page.getByLabel('Nama klien').fill('PT Uji Logo');
  await page.getByLabel('Logo (opsional)').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'),
  });
  await simpan(page);
  await expect(page.getByText('Berkas ini bukan gambar')).toBeVisible();
  await expect(page.getByLabel('Nama klien')).toHaveValue('PT Uji Logo');

  await page.getByLabel('Logo (opsional)').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  await page.goto('/');
  const logo = page.getByAltText('PT Uji Logo');
  await logo.scrollIntoViewIfNeeded();
  await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('layanan: dasar hukum baru tampil setelah ditinjau, dan hilang bila diubah', async ({ page }) => {
  await page.goto('/admin/layanan/baru');
  await page.getByLabel('Nama layanan').fill('Layanan Uji');
  await page.getByLabel('Ringkasan').fill('Sesuai Permenaker No. 1');
  await page.getByLabel('Jenis alat, satu per baris').fill('Alat A\nAlat B');
  await page.getByLabel('Peraturan yang dirujuk').fill('Peraturan Uji Nomor 1');
  await simpan(page);
  await expect(page.getByText(/Pindahkan ke kolom Dasar hukum/)).toBeVisible();
  await page.getByLabel('Ringkasan').fill('Ringkasan layanan uji.');
  await simpan(page);
  await expect(page.getByRole('status')).toContainText('belum tampil');
  const edit = page.url();

  const publik = async () => {
    await page.goto('/layanan/layanan-uji');
    const ada = await page.getByText('Peraturan Uji Nomor').count();
    await page.goto(edit);
    return ada;
  };
  expect(await publik()).toBe(0);
  await page.getByLabel('Nama Ahli K3 peninjau').fill('Ahli Uji');
  await page.getByLabel(/sudah dicek ke sumber resmi/).check();
  await simpan(page);
  await expect(page.getByText(/Ditinjau Ahli Uji/)).toBeVisible();
  expect(await publik()).toBe(1);
  await page.getByLabel('Peraturan yang dirujuk').fill('Peraturan Uji Nomor 2');
  await simpan(page);
  await expect(page.getByText('Perlu ditinjau Ahli K3')).toBeVisible();
  expect(await publik()).toBe(0);

  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByRole('status')).toContainText('diarsipkan');
  expect((await page.request.get('/layanan/layanan-uji')).status()).toBe(404);
});

test('pengaturan: data kosong ditandai, validasi, dan langsung tampil di publik', async ({ page }) => {
  await page.goto('/admin/pengaturan');
  await expect(page.getByText('Belum diisi').first()).toBeVisible();
  // Kolom khusus memakai jenis isian yang benar, bukan teks biasa.
  await expect(page.getByLabel('Email')).toHaveAttribute('type', 'email');
  const tanggal = page.getByLabel('SK berlaku sampai');
  await expect(tanggal).toHaveAttribute('type', 'date');
  await tanggal.fill('2027-01-12');
  await simpan(page);
  await expect(page.getByText('Tersimpan: 12 Januari 2027.')).toBeVisible();
  await expect(tanggal).toHaveValue('2027-01-12');
  await tanggal.fill('');

  await page.getByLabel('NIB').fill('123');
  await simpan(page);
  await expect(page.getByText('NIB terdiri dari 13 angka.')).toBeVisible();
  await page.getByLabel('NIB').fill('1234567890123');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Perubahan tersimpan.');
  await page.goto('/tentang');
  await page.getByRole('navigation', { name: 'Utama' }).getByRole('link', { name: 'Legalitas' }).click();
  await expect(page.locator('footer').getByText('1234567890123')).toBeInViewport();
  await page.goto('/admin/pengaturan');
  await page.getByLabel('NIB').fill('');
  await simpan(page);
  await expect(page.getByRole('status')).toBeVisible();
});

test('kiriman dari situs lain ditolak walau sudah login', async ({ request }) => {
  for (const origin of ['https://jahat.example', 'null']) {
    const r = await request.post('/admin/pengaturan', { headers: { origin }, form: { companyName: 'Diretas' } });
    expect(r.status()).toBe(403);
  }
  expect(await (await request.get('/admin/pengaturan')).text()).not.toContain('Diretas');
});

test('halaman admin tidak meluber di layar 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const berkas = readFileSync('src/layouts/Admin.astro', 'utf8');
  const menu = [...berkas.matchAll(/\['(\/admin[^']*)'/g)].map((m) => m[1]);
  for (const p of [...menu, '/admin/layanan/1', '/admin/layanan/alat/1', '/admin/klien/baru']) {
    const r = await page.goto(p);
    expect(r?.status(), p).toBe(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(360);
  }
});
