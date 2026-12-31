/** 6289620182808 → 0896 2018 2808 */
export const formatWhatsapp = (nomor: string) =>
  nomor.replace(/^62/, '0').replace(/(\d{4})(?=\d)/g, '$1 ');

/** ["Tower crane", "Genset", "Hoist"] → "Tower crane, genset, dan hoist". Singkatan seperti "AC" tetap besar. */
export function gabung(items: string[]) {
  const kata = items.map((x, i) => (i && /^\p{Lu}(?!\p{Lu})/u.test(x) ? x[0].toLowerCase() + x.slice(1) : x));
  if (kata.length < 3) return kata.join(' dan ');
  return `${kata.slice(0, -1).join(', ')}, dan ${kata.at(-1)}`;
}

/** (021) 56924109 → tel:+622156924109 */
export const telHref = (telepon: string) => 'tel:' + telepon.replace(/\D/g, '').replace(/^0/, '+62');

export const waHref = (nomor: string, pesan?: string) =>
  `https://wa.me/${nomor}` + (pesan ? `?text=${encodeURIComponent(pesan)}` : '');

/** Tujuan tombol Konsultasi K3 Gratis dan ikon chat di pojok halaman. */
export const konsultasiHref = (nomor: string) =>
  waHref(nomor, 'Halo Admin Fortuna Prima Insani, saya ingin konsultasi riksa uji K3.');

interface Alamat {
  street: string | null;
  city: string | null;
  postalCode: string | null;
}
export const formatAlamat = (a: Alamat) =>
  [a.street, [a.city, a.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ');

const timeZone = 'Asia/Jakarta';
const tanggalPanjang = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone });
const tanggalJam = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone });
export const formatTanggal = (t: Date | string) => tanggalPanjang.format(new Date(t));
export const formatWaktu = (t: Date) => tanggalJam.format(t);
/** YYYY-MM-DD hari ini di Jakarta, untuk membandingkan masa berlaku. */
export const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

/** SK dan NIB yang boleh tampil. SK yang lewat masa berlakunya disembunyikan; admin diberi peringatan. */
export function dataIzin(p: { skNumber: string | null; skValidUntil: string | null; nib: string | null } | null) {
  if (!p) return [];
  const sk = !p.skValidUntil || p.skValidUntil >= hariIni() ? p.skNumber : null;
  return [
    ['Nomor SK PJK3', sk],
    ['Masa berlaku SK', sk && p.skValidUntil && `Sampai ${formatTanggal(p.skValidUntil)}`],
    ['NIB', p.nib],
  ].filter(([, isi]) => isi);
}
