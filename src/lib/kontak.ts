/** 6289620182808 → 0896 2018 2808 */
export const formatWhatsapp = (nomor: string) =>
  nomor.replace(/^62/, '0').replace(/(\d{4})(?=\d)/g, '$1 ');

/** (021) 56924109 → +622156924109 */
export const telHref = (telepon: string) => 'tel:' + telepon.replace(/\D/g, '').replace(/^0/, '+62');

export const waHref = (nomor: string, pesan?: string) =>
  `https://wa.me/${nomor}` + (pesan ? `?text=${encodeURIComponent(pesan)}` : '');
