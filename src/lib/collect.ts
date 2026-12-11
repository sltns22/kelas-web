import type { Paged } from './schemas.ts';

/** Halaman API terbesar yang diizinkan backend. */
export const API_MAX_PAGE_SIZE = 30;
/** Batas aman: 50 halaman x 30 = 1500 butir. Cukup untuk satu sekolah bertahun-tahun. */
const MAX_PAGES = 50;

/** Mengambil semua butir dari daftar berhalaman, berhenti saat habis atau mencapai batas. */
export async function collectAll<T>(fetchPage: (page: number) => Promise<Paged<T>>): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await fetchPage(page);
    items.push(...result.items);
    if (result.items.length === 0 || items.length >= result.total) break;
  }
  return items;
}
