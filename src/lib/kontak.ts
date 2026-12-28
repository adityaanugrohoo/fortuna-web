/** 6289620182808 → 0896 2018 2808 */
export const formatWhatsapp = (nomor: string) =>
  nomor.replace(/^62/, '0').replace(/(\d{4})(?=\d)/g, '$1 ');

/** (021) 56924109 → tel:+622156924109 */
export const telHref = (telepon: string) => 'tel:' + telepon.replace(/\D/g, '').replace(/^0/, '+62');

export const waHref = (nomor: string, pesan?: string) =>
  `https://wa.me/${nomor}` + (pesan ? `?text=${encodeURIComponent(pesan)}` : '');

export const pesanUmum = 'Halo, saya ingin bertanya tentang riksa uji K3.';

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
