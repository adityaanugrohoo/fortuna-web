// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Alamat resmi situs untuk Google dan pratinjau tautan.
  site: 'https://fortunapjk3.com',
  // Semua halaman dirender saat diminta, supaya perubahan admin langsung tampil.
  output: 'server',
  trailingSlash: 'never',
  // passthrough: tidak memakai Cloudflare Images.
  adapter: cloudflare({
    imageService: 'passthrough',
    // Tes browser memakai D1/R2 terpisah supaya data lokal tidak tercampur.
    persistState: process.env.STATE_LOKAL ? { path: process.env.STATE_LOKAL } : true,
  }),
  // Tanpa ini adapter menambahkan binding KV untuk Astro Sessions.
  session: false,
  vite: {
    plugins: [tailwindcss()],
    // Skrip selalu jadi berkas terpisah agar lolos CSP script-src 'self'.
    build: { assetsInlineLimit: 0 },
  },
});
