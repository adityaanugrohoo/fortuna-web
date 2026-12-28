import { expect, test } from 'vitest';
import { formatWhatsapp, telHref, waHref } from '../src/lib/kontak';

test('format nomor dan tautan kontak', () => {
  expect(formatWhatsapp('6289620182808')).toBe('0896 2018 2808');
  expect(telHref('(021) 56924109')).toBe('tel:+622156924109');
  expect(waHref('62896', 'a & b\nc')).toBe('https://wa.me/62896?text=a%20%26%20b%0Ac');
});
