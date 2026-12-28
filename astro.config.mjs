// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  adapter: cloudflare(),
  // Tanpa ini adapter menambahkan binding KV untuk Astro Sessions.
  session: false,
  vite: { plugins: [tailwindcss()] },
});
