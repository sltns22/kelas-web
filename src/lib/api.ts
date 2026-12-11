import type { z } from 'zod';
import { TtlCache } from './cache.ts';
import {
  achievementListSchema,
  albumDetailSchema,
  albumListSchema,
  homeSchema,
  postDetailSchema,
  postListSchema,
  siteInfoSchema,
  sitePageSchema,
  staffListSchema,
  type PostKind,
  type SitePageSlug,
} from './schemas.ts';

const HTTP_NOT_FOUND = 404;
const HTTP_BAD_REQUEST = 400;
export const API_TIMEOUT_MS = 5_000;
export const API_CACHE_TTL_MS = 60_000;
const API_CACHE_MAX_ENTRIES = 300;

/** Data yang diminta memang tidak ada (sekolah, berita, atau album). Halaman menjadi 404. */
export class ApiNotFoundError extends Error {
  override name = 'ApiNotFoundError';
}

/** API mati, lambat, atau menjawab di luar kontrak. Halaman menjadi 503 tanpa rincian galat. */
export class ApiUnavailableError extends Error {
  override name = 'ApiUnavailableError';
}

export interface ApiClientOptions {
  apiUrl: string;
  schoolSlug: string;
  internalApiKey?: string | undefined;
  timeoutMs?: number;
  cache?: TtlCache<unknown>;
  fetchImpl?: typeof fetch;
}

export interface ListQuery {
  page: number;
  pageSize: number;
}

export function createApiClient(options: ApiClientOptions) {
  const timeoutMs = options.timeoutMs ?? API_TIMEOUT_MS;
  const cache = options.cache ?? new TtlCache<unknown>({ ttlMs: API_CACHE_TTL_MS, maxEntries: API_CACHE_MAX_ENTRIES });
  const fetchImpl = options.fetchImpl ?? fetch;
  const school = `/public/schools/${encodeURIComponent(options.schoolSlug)}`;

  async function request(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchImpl(`${options.apiUrl}/api${path}`, {
        headers: { accept: 'application/json', ...(options.internalApiKey ? { 'x-internal-key': options.internalApiKey } : {}) },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (cause) {
      throw new ApiUnavailableError(`Permintaan ${path} gagal`, { cause });
    }
    // 400 hanya muncul bila parameter di luar batas API, jadi bagi pengunjung sama dengan "tidak ada".
    if (response.status === HTTP_NOT_FOUND || response.status === HTTP_BAD_REQUEST) {
      throw new ApiNotFoundError(`Tidak ditemukan: ${path}`);
    }
    if (!response.ok) throw new ApiUnavailableError(`API menjawab ${response.status} untuk ${path}`);
    try {
      return await response.json();
    } catch (cause) {
      throw new ApiUnavailableError(`Jawaban ${path} bukan JSON`, { cause });
    }
  }

  async function get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    const cached = cache.get(path);
    if (cached !== undefined) return cached as T;
    const parsed = schema.safeParse(await request(path));
    if (!parsed.success) throw new ApiUnavailableError(`Jawaban ${path} tidak sesuai kontrak`, { cause: parsed.error });
    cache.set(path, parsed.data);
    return parsed.data;
  }

  const listParams = (query: ListQuery, kind?: PostKind) => {
    const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
    if (kind) params.set('kind', kind);
    return params.toString();
  };

  return {
    home: () => get(`${school}/home`, homeSchema),
    site: () => get(school, siteInfoSchema),
    page: (slug: SitePageSlug) => get(`${school}/pages/${slug}`, sitePageSchema),
    posts: (query: ListQuery & { kind?: PostKind | undefined }) =>
      get(`${school}/posts?${listParams(query, query.kind)}`, postListSchema),
    post: (slug: string) => get(`${school}/posts/${encodeURIComponent(slug)}`, postDetailSchema),
    albums: (query: ListQuery) => get(`${school}/albums?${listParams(query)}`, albumListSchema),
    album: (slug: string) => get(`${school}/albums/${encodeURIComponent(slug)}`, albumDetailSchema),
    staff: () => get(`${school}/staff`, staffListSchema),
    achievements: () => get(`${school}/achievements`, achievementListSchema),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
