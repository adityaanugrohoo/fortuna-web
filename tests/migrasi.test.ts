import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from 'vitest';

test('migrasi banyak alat memindahkan permintaan lama tanpa ada yang hilang', () => {
  const db = new DatabaseSync(':memory:');
  const berkas = readdirSync('drizzle').filter((f) => f.endsWith('.sql')).sort();
  const jalankan = (f: string) => db.exec(readFileSync(`drizzle/${f}`, 'utf8'));
  const batas = berkas.findIndex((f) => f.startsWith('0004'));
  berkas.slice(0, batas).forEach(jalankan);

  const isi = db.prepare(
    'INSERT INTO quote_requests (name, company, whatsapp, equipment, units, city, notes, consent_at, status, archived_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
  );
  isi.run('Budi', null, '62812', 'Forklift', 3, 'Bekasi', null, 1, 'baru', null);
  isi.run('Sari', 'PT "A"', '62813', 'Alat "khusus", 5\' & lainnya', 9999, 'Karawang', 'x', 2, 'selesai', 99);
  const baca = () => db.prepare('SELECT * FROM quote_requests ORDER BY id').all() as Record<string, unknown>[];
  const lama = baca();

  berkas.slice(batas).forEach(jalankan);
  const baru = baca();
  expect(baru).toHaveLength(2);
  for (const [i, b] of baru.entries()) {
    expect(b).toMatchObject(lama[i]);
    expect(JSON.parse(b.items as string)).toEqual([{ alat: lama[i].equipment, unit: lama[i].units }]);
  }
});
