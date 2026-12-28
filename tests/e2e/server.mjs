// Menyiapkan D1/R2 kosong khusus tes, lalu menjalankan situs.
//   node tests/e2e/server.mjs       hasil build produksi, port 4321
//   node tests/e2e/server.mjs dev   dev server dengan login tiruan, port 4322
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

const dev = process.argv[2] === 'dev';
const state = dev ? '.wrangler/e2e-dev' : '.wrangler/e2e';
rmSync(state, { recursive: true, force: true });
const jalankan = (perintah) =>
  execSync(perintah, { stdio: 'inherit', env: { ...process.env, CI: '1', STATE_LOKAL: state } });
jalankan(`npx wrangler d1 migrations apply DB --local --persist-to ${state}`);
if (dev) jalankan('npx astro dev --port 4322');
else {
  jalankan('npx astro build');
  jalankan('npx astro preview');
}
