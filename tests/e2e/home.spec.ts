import { expect, test } from '@playwright/test';

for (const lebar of [360, 768, 1440]) {
  test(`layout tidak meluber di ${lebar}px`, async ({ page }) => {
    await page.setViewportSize({ width: lebar, height: 800 });
    for (const url of ['/', '/tidak-ada']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(lebar);
    }
  });
}

test('404 memakai status dan noindex yang benar', async ({ page }) => {
  const respons = await page.goto('/tidak-ada');
  expect(respons?.status()).toBe(404);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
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

test('font Archivo dimuat dari server sendiri', async ({ page }) => {
  const luar: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== 'localhost') luar.push(r.url());
  });
  await page.goto('/');
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('780 40px Archivo')))).toBe(true);
  expect(luar).toEqual([]);
});
