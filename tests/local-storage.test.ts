import { drizzle } from 'drizzle-orm/d1';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { getPlatformProxy } from 'wrangler';

// Penyimpanan sementara: tidak menyentuh data lokal di .wrangler/.
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ persist: false });
});
afterAll(() => proxy?.dispose());

test('D1 lokal bisa ditulis dan dibaca lewat Drizzle', async () => {
  const cek = sqliteTable('cek', { id: integer().primaryKey(), isi: text().notNull() });
  await proxy.env.DB.exec('CREATE TABLE cek (id INTEGER PRIMARY KEY, isi TEXT NOT NULL)');
  const db = drizzle(proxy.env.DB);
  await db.insert(cek).values({ isi: 'halo' });
  expect(await db.select().from(cek)).toEqual([{ id: 1, isi: 'halo' }]);
});

test('R2 lokal bisa ditulis dan dibaca', async () => {
  await proxy.env.BUCKET.put('cek.txt', 'halo');
  expect(await (await proxy.env.BUCKET.get('cek.txt'))?.text()).toBe('halo');
});
