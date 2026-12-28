import { expect, test } from '@playwright/test';

test('halaman awal tampil dengan gaya Tailwind', async ({ page }) => {
  await page.goto('/');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('Lingkungan siap');
  await expect(heading).toHaveCSS('padding-top', '32px');
});
