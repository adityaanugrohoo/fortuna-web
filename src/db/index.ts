import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

/** Dipanggil dengan `env.DB` di Worker dan dengan D1 sementara di tes. */
export const buatDb = (d1: D1Database) => drizzle(d1, { schema, casing: 'snake_case' });
export type Db = ReturnType<typeof buatDb>;
