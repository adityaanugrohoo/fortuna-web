import { expect, test } from 'vitest';
import { dataIzin, gabung, formatWhatsapp, telHref, waHref } from '../src/lib/kontak';

test('format nomor dan tautan kontak', () => {
  expect(formatWhatsapp('6289620182808')).toBe('0896 2018 2808');
  expect(telHref('(021) 56924109')).toBe('tel:+622156924109');
  expect(waHref('62896', 'a & b\nc')).toBe('https://wa.me/62896?text=a%20%26%20b%0Ac');
});

test('data izin: yang kosong dan SK yang lewat masa berlakunya tidak keluar', () => {
  const kosong = { skNumber: null, skValidUntil: null, nib: null };
  expect(dataIzin(null)).toEqual([]);
  expect(dataIzin(kosong)).toEqual([]);
  expect(dataIzin({ ...kosong, skNumber: 'SK-1', skValidUntil: '2000-01-01', nib: '1' })).toEqual([['NIB', '1']]);
  expect(dataIzin({ ...kosong, skNumber: 'SK-1', skValidUntil: '2999-01-31' })).toEqual([
    ['Nomor SK PJK3', 'SK-1'],
    ['Masa berlaku SK', 'Sampai 31 Januari 2999'],
  ]);
});

test('daftar alat ditulis sebagai kalimat', () => {
  expect(gabung(['Tower crane', 'Genset', 'AC sentral'])).toBe('Tower crane, genset, dan AC sentral');
  expect(gabung(['Genset', 'Hoist'])).toBe('Genset dan hoist');
  expect(gabung(['Genset'])).toBe('Genset');
});
