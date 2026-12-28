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

export const formatTanggal = (tanggal: Date | string) =>
  new Date(tanggal).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
