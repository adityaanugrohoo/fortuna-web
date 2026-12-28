import { env } from 'cloudflare:workers';
import type { APIContext } from 'astro';
import { defineMiddleware } from 'astro:middleware';
import { asalSah, emailDariAccess, ruteAdmin } from './lib/admin/akses';
import { loginTiruan } from './lib/admin/login-tiruan';

const csp = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  'frame-src https://challenges.cloudflare.com',
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const tolak = (pesan: string) =>
  new Response(
    `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Akses ditolak</title><body style="font:17px/1.5 Arial,sans-serif;margin:10vh auto;max-width:34em;padding:0 18px"><h1>Akses ditolak</h1><p>${pesan}</p>`,
    { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );

async function bukaAdmin(context: APIContext, next: () => Promise<Response>) {
  const email =
    (import.meta.env.DEV && loginTiruan(context.url)) ||
    (await emailDariAccess(context.request, { tim: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD }));
  if (!email) return tolak('Halaman ini hanya untuk admin yang masuk lewat Cloudflare Access.');
  if (!asalSah(context.request, context.url)) return tolak('Permintaan tidak berasal dari halaman admin.');
  context.locals.admin = { email };
  return next();
}

export const onRequest = defineMiddleware(async (context, next) => {
  // routePattern ikut diperiksa supaya penulisan URL yang aneh tidak bisa melewati penjaga.
  const admin = ruteAdmin(context.url.pathname) || ruteAdmin(context.routePattern);
  const asli = admin ? await bukaAdmin(context, next) : await next();
  const response = new Response(asli.body, asli);
  const { headers } = response;
  if (admin) headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (admin || context.request.method !== 'GET') headers.set('Cache-Control', 'private, no-store');
  // Dev server Vite memakai skrip inline, jadi CSP hanya untuk build produksi.
  if (import.meta.env.PROD) {
    headers.set('Content-Security-Policy', csp);
    headers.set('Strict-Transport-Security', 'max-age=31536000');
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return response;
});
