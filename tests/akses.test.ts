import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { beforeAll, expect, test, vi } from 'vitest';
import { asalSah, emailDariAccess, ruteAdmin } from '../src/lib/admin/akses';

const tim = 'contoh.cloudflareaccess.com';
const aud = 'aud-situs-ini';
let asli: CryptoKeyPair;
let palsu: CryptoKeyPair;
let jwks: ReturnType<typeof createLocalJWKSet>;
beforeAll(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  asli = (await generateKeyPair('RS256')) as CryptoKeyPair;
  palsu = (await generateKeyPair('RS256')) as CryptoKeyPair;
  jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(asli.publicKey)), kid: 'k1', alg: 'RS256' }] });
});

const token = (ubah: { iss?: string; aud?: string; exp?: number; kunci?: CryptoKey; isi?: object } = {}) => {
  const kini = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: 'admin@contoh.id', ...ubah.isi })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject('u1')
    .setIssuedAt(kini - 7200)
    .setIssuer(ubah.iss ?? `https://${tim}`)
    .setAudience(ubah.aud ?? aud)
    .setExpirationTime(ubah.exp ?? kini + 600)
    .sign(ubah.kunci ?? asli.privateKey);
};
const cek = (jwt: string | null, konfig: { tim?: string; aud?: string } = { tim, aud }) =>
  emailDariAccess(
    new Request('https://situs/admin', { headers: jwt === null ? {} : { 'cf-access-jwt-assertion': jwt } }),
    { tim: konfig.tim, aud: konfig.aud },
    jwks,
  );

test('token Access yang sah diterima', async () => {
  expect(await cek(await token())).toBe('admin@contoh.id');
});

test('token tidak sah selalu ditolak', async () => {
  expect(await cek(null)).toBeNull();
  expect(await cek('bukan.jwt.asli')).toBeNull();
  expect(await cek(await token({ kunci: palsu.privateKey })), 'tanda tangan palsu').toBeNull();
  expect(await cek(await token({ iss: 'https://lain.cloudflareaccess.com' })), 'issuer lain').toBeNull();
  expect(await cek(await token({ aud: 'aplikasi-lain' })), 'audience lain').toBeNull();
  expect(await cek(await token({ exp: Math.floor(Date.now() / 1000) - 5 })), 'kedaluwarsa').toBeNull();
  expect(await cek(await token({ isi: { email: undefined } })), 'tanpa email').toBeNull();
  const [, isi] = (await token()).split('.');
  const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${isi}.`;
  expect(await cek(none), 'alg none').toBeNull();
});

test('konfigurasi kosong menolak token yang sah sekalipun', async () => {
  const jwt = await token();
  for (const k of [{}, { tim }, { aud }, { tim: '', aud: '' }, { tim: 'jahat.example', aud }])
    expect(await cek(jwt, k)).toBeNull();
});

test('variasi penulisan rute admin tetap dikenali', () => {
  for (const p of ['/admin', '/admin/', '/admin/klien/1', '/Admin', '/%61dmin', '//admin', '/api/admin/penawaran.csv', '/api//admin'])
    expect(ruteAdmin(p), p).toBe(true);
  for (const p of ['/', '/administrasi', '/artikel/admin', '/api/lain']) expect(ruteAdmin(p), p).toBe(false);
});

test('perubahan data hanya dari asal yang sama', () => {
  const url = new URL('https://situs.id/admin/klien');
  const minta = (method: string, origin?: string) =>
    asalSah(new Request(url, { method, headers: origin ? { origin } : {} }), url);
  expect(minta('GET')).toBe(true);
  expect(minta('POST', 'https://situs.id')).toBe(true);
  for (const o of [undefined, 'null', 'https://jahat.id', 'http://situs.id']) expect(minta('POST', o)).toBe(false);
});
