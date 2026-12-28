// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://fortunaprimainsani.com',
  // Semua halaman dirender saat diminta, supaya perubahan admin langsung tampil.
  output: 'server',
  trailingSlash: 'never',
  // passthrough: tidak memakai Cloudflare Images.
  adapter: cloudflare({ imageService: 'passthrough' }),
  // Tanpa ini adapter menambahkan binding KV untuk Astro Sessions.
  session: false,
  vite: {
    plugins: [tailwindcss()],
    // Skrip selalu jadi berkas terpisah agar lolos CSP script-src 'self'.
    build: { assetsInlineLimit: 0 },
  },
});
