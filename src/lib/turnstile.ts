/** Memeriksa token ke Cloudflare. Tanpa kunci rahasia selalu gagal, bukan lolos. */
export async function verifikasiTurnstile(token: string, rahasia: string | undefined) {
  if (!rahasia) throw new Error('TURNSTILE_SECRET_KEY belum diisi');
  if (!token || token.length > 2048) return false;
  const respons = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: rahasia, response: token }),
    signal: AbortSignal.timeout(8000),
  });
  if (!respons.ok) throw new Error(`Turnstile menjawab ${respons.status}`);
  const hasil = await respons.json<{ success: boolean; 'error-codes'?: string[] }>();
  // Kesalahan konfigurasi bukan kesalahan pengunjung.
  if (hasil['error-codes']?.some((k) => k.includes('secret') || k === 'internal-error'))
    throw new Error('Konfigurasi Turnstile bermasalah');
  return hasil.success === true;
}
