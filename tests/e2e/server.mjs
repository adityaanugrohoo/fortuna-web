// Menyiapkan D1 kosong khusus tes, lalu menjalankan hasil build produksi.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

const state = '.wrangler/e2e';
rmSync(state, { recursive: true, force: true });
const jalankan = (perintah) =>
  execSync(perintah, { stdio: 'inherit', env: { ...process.env, CI: '1', STATE_LOKAL: state } });
jalankan(`npx wrangler d1 migrations apply DB --local --persist-to ${state}`);
jalankan('npx astro build');
jalankan('npx astro preview');
