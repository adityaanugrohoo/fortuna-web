import { micromark } from 'micromark';

/**
 * micromark secara bawaan mengubah HTML mentah menjadi teks dan membuang tautan javascript:.
 * Jangan aktifkan allowDangerousHtml / allowDangerousProtocol.
 */
export const keHtml = (md: string) =>
  // Judul halaman sudah memakai H1, jadi "# Judul" di isi diturunkan ke H2.
  micromark(md).replace(/<(\/?)h1>/g, '<$1h2>');
