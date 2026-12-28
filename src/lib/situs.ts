import { env } from 'cloudflare:workers';
import { buatDb } from '../db';
import { ambilSitus } from './konten';

export type { Situs } from './konten';
export const db = () => buatDb(env.DB);

/** Data header/footer, dibaca sekali per permintaan walau dipakai halaman dan layout. */
export const situs = (locals: App.Locals) => (locals.situs ??= ambilSitus(db()));
