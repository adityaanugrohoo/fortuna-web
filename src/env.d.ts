declare namespace App {
  interface Locals {
    situs?: Promise<import('./lib/konten').Situs>;
    /** Hanya terisi setelah token Access diverifikasi di middleware. */
    admin: { email: string };
  }
}
