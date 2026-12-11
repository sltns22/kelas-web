import type { AstroGlobal } from 'astro';
import { ApiNotFoundError, ApiUnavailableError, createApiClient } from './api.ts';
import { config } from './config.ts';

export const api = createApiClient({ apiUrl: config.apiUrl, schoolSlug: config.schoolSlug, internalApiKey: config.internalApiKey });

const DEFAULT_POSTS_PER_PAGE = 9;
const DEFAULT_ALBUMS_PER_PAGE = 12;
export const POSTS_PER_PAGE = config.listPageSize ?? DEFAULT_POSTS_PER_PAGE;
export const ALBUMS_PER_PAGE = config.listPageSize ?? DEFAULT_ALBUMS_PER_PAGE;

/**
 * Memuat data halaman. Data tidak ada menjadi halaman 404; API mati atau lambat menjadi 503.
 * Rincian galat hanya masuk log server, tidak pernah ke pengunjung.
 */
export async function load<T>(astro: AstroGlobal, loader: () => Promise<T>): Promise<T | Response> {
  try {
    return await loader();
  } catch (error) {
    if (error instanceof ApiNotFoundError) return notFound(astro);
    if (error instanceof ApiUnavailableError) {
      console.warn(`[kelas-web] API tidak tersedia: ${error.message}`);
      return astro.rewrite('/503');
    }
    throw error;
  }
}

export function notFound(astro: AstroGlobal): Promise<Response> {
  return astro.rewrite('/404');
}

/** Info sekolah untuk kepala dan kaki halaman galat. Bila API tidak bisa dihubungi, tampil tanpa info. */
export async function siteOrNull() {
  try {
    return await api.site();
  } catch {
    return null;
  }
}
