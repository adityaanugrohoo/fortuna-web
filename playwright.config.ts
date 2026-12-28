import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  fullyParallel: true,
  testDir: 'tests/e2e',
  projects: [
    {
      // Menguji hasil build produksi, termasuk header keamanan dan penolakan admin.
      name: 'produksi',
      testIgnore: 'admin/**',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4321' },
    },
    {
      // Halaman admin hanya bisa dibuka dengan login tiruan, yang hanya ada di dev server.
      name: 'admin',
      testDir: 'tests/e2e/admin',
      fullyParallel: false,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4322' },
    },
  ],
  webServer: [
    { command: 'npm run preview:e2e', url: 'http://localhost:4321', timeout: 120_000 },
    { command: 'npm run preview:e2e -- dev', url: 'http://localhost:4322', timeout: 120_000 },
  ],
});
