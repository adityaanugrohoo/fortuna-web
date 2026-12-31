import { expect, test, type Page } from '@playwright/test';

const simpan = (page: Page) => page.getByRole('button', { name: 'Simpan', exact: true }).click();

async function unggahFoto(page: Page, judul: string, isi: string) {
  await page.goto('/admin/galeri/baru');
  const besar = await page.evaluate(() => {
    const k = Object.assign(document.createElement('canvas'), { width: 3200, height: 2400 });
    k.getContext('2d')!.fillRect(0, 0, 3200, 2400);
    return k.toDataURL('image/jpeg').split(',')[1];
  });
  await page.getByLabel('Foto', { exact: true }).setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(besar, 'base64') });
  await expect(page.getByAltText('Pratinjau gambar')).toHaveAttribute('src', /^blob:/);
  await expect(page.getByRole('button', { name: 'Simpan', exact: true })).toBeEnabled();
  await page.getByLabel('Judul').fill(judul);
  await page.getByLabel('Isi foto').fill(isi);
  await simpan(page);
  await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  return page.url();
}

test('galeri: foto besar diperkecil di browser, tampil di situs, lalu diarsipkan', async ({ page }) => {
  const edit = await unggahFoto(page, 'Foto Uji', 'Kotak hitam untuk pengujian');

  await page.goto('/galeri');
  const foto = page.getByAltText('Kotak hitam untuk pengujian');
  await expect(foto).toHaveAttribute('width', '1600');
  await expect(foto).toHaveAttribute('height', '1200');
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1600);

  await page.goto('/');
  await expect(page.locator('#galeri').getByAltText('Kotak hitam untuk pengujian')).toBeVisible();
  await page.getByRole('link', { name: 'Lihat semua foto' }).click();
  await expect(page).toHaveURL(/\/galeri$/);

  await page.goto(edit);
  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByRole('status')).toContainText('diarsipkan');
  await page.goto('/galeri');
  await expect(page.getByAltText('Kotak hitam untuk pengujian')).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('#galeri')).toHaveCount(0);
});

test('slideshow beranda: selalu bergeser tepat satu foto, sendiri maupun lewat panah', async ({ page }) => {
  const edit: string[] = [];
  for (const n of ['1', '2', '3']) edit.push(await unggahFoto(page, `Foto ${n}`, n));
  const kiri = page.getByRole('button', { name: 'Foto sebelumnya' });
  const kanan = page.getByRole('button', { name: 'Foto berikutnya' });

  // Admin menampilkan posisi dan angka urutan sesuai tampilan di beranda.
  await page.goto('/admin/galeri');
  await expect(page.getByRole('listitem').filter({ hasText: 'Foto 3' })).toContainText(/Tampil ke-1\s*Urutan 0/);
  await expect(page.getByRole('listitem').filter({ hasText: 'Foto 1' })).toContainText(/Tampil ke-3\s*Urutan 0/);

  // Di layar lebar semua foto sudah terlihat, jadi panah tidak perlu.
  await page.goto('/');
  await expect(page.locator('#galeri img')).toHaveCount(3);
  await expect(kanan).toBeHidden();

  // Tetap jalan walau efek animasi di perangkat dimatikan. Waktu dikendalikan supaya hasilnya pasti.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.clock.install({ time: 0 });
  await page.goto('/');
  await page.clock.pauseAt(60_000);
  await page.locator('#galeri').scrollIntoViewIfNeeded();
  const tampil = () =>
    page.locator('#galeri ul').evaluate(async (ul) => {
      await Promise.all(ul.getAnimations({ subtree: true }).map((a) => a.finished));
      const kiri = ul.getBoundingClientRect().left;
      return [...ul.children].find((li) => Math.abs(li.getBoundingClientRect().left - kiri) < 2)?.querySelector('img')?.alt;
    });

  // Urutan galeri: foto terbaru lebih dulu.
  expect(await tampil()).toBe('3');
  for (const alt of ['2', '1', '3', '2']) {
    await page.clock.runFor(5000);
    expect(await tampil()).toBe(alt);
  }
  for (const [panah, alt] of [[kanan, '1'], [kanan, '3'], [kanan, '2'], [kiri, '3'], [kiri, '1'], [kiri, '2']] as const) {
    await panah.click();
    expect(await tampil()).toBe(alt);
  }
  // Setelah diklik, geseran otomatis tetap berlanjut.
  await page.clock.runFor(5000);
  expect(await tampil()).toBe('1');

  for (const url of edit) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Arsipkan' }).click();
    await expect(page.getByRole('status')).toContainText('diarsipkan');
  }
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

test('slideshow logo klien: bergeser sendiri tepat satu logo, tanpa panah', async ({ page }) => {
  for (const n of ['A', 'B', 'C']) {
    await page.goto('/admin/klien/baru');
    await page.getByLabel('Nama klien').fill(`PT Geser ${n}`);
    await simpan(page);
    await expect(page.getByRole('status')).toHaveText('Data baru tersimpan.');
  }
  await page.setViewportSize({ width: 375, height: 800 });
  // Waktu dihentikan supaya geseran otomatis tidak menyela.
  await page.clock.install({ time: 0 });
  await page.goto('/');
  await page.clock.pauseAt(60_000);
  const logo = page.locator('#klien li').filter({ hasText: 'PT Geser' });
  await expect(logo).toHaveCount(3);
  const kiri = (n: string) => logo.filter({ hasText: `PT Geser ${n}` }).evaluate((li) => Math.round(li.getBoundingClientRect().left));
  await expect(page.locator('#klien button')).toHaveCount(0);
  await page.locator('#klien').scrollIntoViewIfNeeded();
  const awal = await kiri('A');
  for (const n of ['B', 'C']) {
    await page.clock.runFor(3000);
    expect(await kiri(n)).toBe(awal);
  }
});
