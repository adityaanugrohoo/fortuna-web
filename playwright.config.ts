import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  fullyParallel: true,
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4321' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: {
    // Menguji hasil build produksi, termasuk header keamanannya.
    command: 'npm run db:migrate:local && npm run build && npm run preview',
    url: 'http://localhost:4321',
    timeout: 120_000,
    env: { CI: '1' },
  },
});
