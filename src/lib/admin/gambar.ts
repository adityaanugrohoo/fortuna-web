import { BATAS_GAMBAR } from './form';

export interface InfoGambar {
  tipe: 'image/jpeg' | 'image/png' | 'image/webp';
  ekstensi: 'jpg' | 'png' | 'webp';
  lebar: number;
  tinggi: number;
}

const cocok = (b: Uint8Array, mulai: number, teks: string) =>
  [...teks].every((c, i) => b[mulai + i] === c.charCodeAt(0));

/** Mengenali gambar dari isinya. Nama berkas dan Content-Type dari browser diabaikan. */
export function periksaGambar(b: Uint8Array): InfoGambar | null {
  if (b.length < 30) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const info = (tipe: InfoGambar['tipe'], ekstensi: InfoGambar['ekstensi'], lebar: number, tinggi: number) =>
    lebar > 0 && tinggi > 0 && lebar <= 12_000 && tinggi <= 12_000 ? { tipe, ekstensi, lebar, tinggi } : null;

  // PNG: tanda tangan 8 byte lalu blok IHDR
  if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && cocok(b, 12, 'IHDR'))
    return info('image/png', 'png', v.getUint32(16), v.getUint32(20));

  if (cocok(b, 0, 'RIFF') && cocok(b, 8, 'WEBP')) {
    if (cocok(b, 12, 'VP8 ') && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a)
      return info('image/webp', 'webp', v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff);
    if (cocok(b, 12, 'VP8L') && b[20] === 0x2f) {
      const bit = v.getUint32(21, true);
      return info('image/webp', 'webp', (bit & 0x3fff) + 1, ((bit >> 14) & 0x3fff) + 1);
    }
    if (cocok(b, 12, 'VP8X'))
      return info('image/webp', 'webp', (v.getUint32(24, true) & 0xffffff) + 1, (v.getUint32(26, true) >>> 8) + 1);
    return null;
  }

  // JPEG: telusuri penanda sampai SOFn yang memuat ukuran gambar
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) {
        i++;
        continue;
      }
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
        return info('image/jpeg', 'jpg', v.getUint16(i + 7), v.getUint16(i + 5));
      const panjang = v.getUint16(i + 2);
      if (m === 0xda || panjang < 2) return null;
      i += 2 + panjang;
    }
  }
  return null;
}

export type HasilUnggah = { galat: string } | { key: string; lebar: number; tinggi: number } | null;

/** null bila tidak ada berkas yang dipilih. */
export async function unggahGambar(bucket: R2Bucket, berkas: FormDataEntryValue | null): Promise<HasilUnggah> {
  if (!(berkas instanceof File) || berkas.size === 0) return null;
  if (berkas.size > BATAS_GAMBAR) return { galat: 'Ukuran gambar maksimal 5 MB.' };
  const isi = new Uint8Array(await berkas.arrayBuffer());
  const info = periksaGambar(isi);
  if (!info) return { galat: 'Berkas ini bukan gambar JPG, PNG, atau WebP yang bisa dibaca.' };
  const key = `${crypto.randomUUID()}.${info.ekstensi}`;
  await bucket.put(key, isi, { httpMetadata: { contentType: info.tipe } });
  return { key, lebar: info.lebar, tinggi: info.tinggi };
}
