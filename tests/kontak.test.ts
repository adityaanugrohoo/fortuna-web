import { expect, test } from 'vitest';
import { gabung, formatWhatsapp, telHref, waHref } from '../src/lib/kontak';

test('format nomor dan tautan kontak', () => {
  expect(formatWhatsapp('6289620182808')).toBe('0896 2018 2808');
  expect(telHref('(021) 56924109')).toBe('tel:+622156924109');
  expect(waHref('62896', 'a & b\nc')).toBe('https://wa.me/62896?text=a%20%26%20b%0Ac');
});

test('daftar alat ditulis sebagai kalimat', () => {
  expect(gabung(['Tower crane', 'Genset', 'AC sentral'])).toBe('Tower crane, genset, dan AC sentral');
  expect(gabung(['Genset', 'Hoist'])).toBe('Genset dan hoist');
  expect(gabung(['Genset'])).toBe('Genset');
});
