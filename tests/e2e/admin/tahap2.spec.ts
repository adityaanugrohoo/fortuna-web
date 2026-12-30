import { expect, test, type Page } from '@playwright/test';

const simpan = (page: Page) => page.getByRole('button', { name: 'Simpan', exact: true }).click();

test('galeri: foto besar diperkecil di browser, tampil di situs, lalu diarsipkan', async ({ page }) => {
  await page.goto('/admin/galeri/baru');
  const besar = await page.evaluate(() => {
    const k = Object.assign(document.createElement('canvas'), { width: 3200, height: 2400 });
    k.getContext('2d')!.fillRect(0, 0, 3200, 2400);
    return k.toDataURL('image/jpeg').split(',')[1];
  });
  await page.getByLabel('Foto', { exact: true }).setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(besar, 'base64') });
  await expect(page.getByAltText('Pratinjau gambar')).toHaveAttribute('src', /^blob:/);
  await expect(page.getByRole('button', { name: 'Simpan', exact: true })).toBeEnabled();
  await page.getByLabel('Judul').fill('Foto Uji');
  await page.getByLabel('Isi foto').fill('Kotak hitam untuk pengujian');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  const edit = page.url();

  await page.goto('/galeri');
  const foto = page.getByAltText('Kotak hitam untuk pengujian');
  await expect(foto).toHaveAttribute('width', '1600');
  await expect(foto).toHaveAttribute('height', '1200');
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1600);

  await page.goto(edit);
  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByRole('status')).toContainText('diarsipkan');
  await page.goto('/galeri');
  await expect(page.getByAltText('Kotak hitam untuk pengujian')).toHaveCount(0);
});

test('faq: tambah, tolak dasar hukum, tampil di beranda', async ({ page }) => {
  await page.goto('/admin/faq/baru');
  await page.getByLabel('Pertanyaan').fill('Apakah ini <b>pertanyaan</b> uji?');
  await page.getByLabel('Jawaban').fill('Sesuai Permenaker No. 8 Tahun 2020.');
  await simpan(page);
  await expect(page.getByText(/FAQ tidak bisa menyebut peraturan/)).toBeVisible();
  await page.getByLabel('Jawaban').fill('Ya.');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  await page.goto('/');
  await expect(page.getByText('Apakah ini <b>pertanyaan</b> uji?')).toBeVisible();
});

test('artikel: draf, terbit, XSS, dan tinjauan dasar hukum', async ({ page }) => {
  const url = '/artikel/artikel-uji';
  const kode = async () => (await page.request.get(url)).status();
  await page.goto('/admin/artikel/baru');
  await page.getByLabel('Judul').fill('Artikel Uji');
  await page.getByLabel('Ringkasan').fill('Ringkasan artikel uji.');
  await page.getByLabel('Isi artikel').fill('## Bagian\n\n<img src=x onerror=alert(1)> [klik](javascript:alert(1)) **tebal**');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  const edit = page.url();
  expect(await kode(), 'draf tidak tampil').toBe(404);

  await page.getByLabel('Terbit', { exact: true }).check();
  await simpan(page);
  expect(await kode()).toBe(200);
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Bagian' })).toBeVisible();
  await expect(page.locator('.tulisan img')).toHaveCount(0);
  await expect(page.locator('.tulisan a')).toHaveAttribute('href', '');

  await page.goto(edit);
  await expect(page.getByLabel('Alamat halaman')).toHaveAttribute('readonly');
  await page.getByLabel('Isi artikel').fill('Menurut Permenaker Nomor 1, uji.');
  await simpan(page);
  await expect(page.getByRole('status')).toContainText('Tersimpan sebagai draf');
  expect(await kode(), 'belum ditinjau').toBe(404);

  await page.getByLabel('Nama Ahli K3 peninjau').fill('Ahli Uji');
  await page.getByLabel(/sudah dicek ke sumber resmi/).check();
  await page.getByLabel('Terbit', { exact: true }).check();
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Perubahan tersimpan.');
  expect(await kode()).toBe(200);
  await page.goto('/artikel');
  await expect(page.getByRole('link', { name: 'Artikel Uji' })).toBeVisible();
});

test('bidang usaha: tambah, tampil di beranda, lalu diarsipkan', async ({ page }) => {
  await page.goto('/admin/usaha/baru');
  await page.getByLabel('Nama bidang usaha').fill('Rumah <b>sakit</b> uji');
  await page.getByLabel('Alat yang biasa diuji, satu per baris').fill('Genset\n\nPenyalur petir');
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  const edit = page.url();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Rumah <b>sakit</b> uji' })).toBeVisible();
  await expect(page.getByText('Genset dan penyalur petir')).toBeVisible();
  await page.goto(edit);
  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByRole('status')).toContainText('diarsipkan');
  await page.goto('/');
  await expect(page.getByText('Genset dan penyalur petir')).toHaveCount(0);
});
