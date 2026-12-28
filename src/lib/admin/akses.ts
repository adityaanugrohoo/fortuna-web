import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

const kunciPerTim = new Map<string, JWTVerifyGetKey>();
const kunciAccess = (tim: string) => {
  let kunci = kunciPerTim.get(tim);
  if (!kunci) {
    // jose menyimpan kunci di memori dan mengambil ulang saat Cloudflare merotasinya.
    kunci = createRemoteJWKSet(new URL(`https://${tim}/cdn-cgi/access/certs`));
    kunciPerTim.set(tim, kunci);
  }
  return kunci;
};

/** Termasuk /Admin, /%61dmin, dan sejenisnya. */
export function ruteAdmin(path: string) {
  let p = path;
  try {
    p = decodeURIComponent(path);
  } catch {
    // path rusak: periksa apa adanya
  }
  return /^\/+(admin|api\/+admin)(\/|$)/i.test(p);
}

export interface KonfigurasiAccess {
  tim: string | undefined;
  aud: string | undefined;
}

/**
 * Email admin dari JWT Cloudflare Access, atau null bila harus ditolak.
 * Konfigurasi kosong, token palsu, dan kunci yang gagal diambil semuanya berarti null.
 */
export async function emailDariAccess(
  request: Request,
  { tim, aud }: KonfigurasiAccess,
  kunci?: JWTVerifyGetKey,
): Promise<string | null> {
  if (!tim || !aud || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(tim)) return null;
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, kunci ?? kunciAccess(tim), {
      issuer: `https://${tim}`,
      audience: aud,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub'],
    });
    return typeof payload.email === 'string' && payload.email ? payload.email : null;
  } catch (error) {
    console.warn('Token Access ditolak:', error instanceof Error ? error.name : 'galat');
    return null;
  }
}

/** Mencegah CSRF: perubahan data hanya diterima dari halaman admin sendiri. */
export const asalSah = (request: Request, url: URL) =>
  request.method === 'GET' || request.method === 'HEAD' || request.headers.get('origin') === url.origin;
