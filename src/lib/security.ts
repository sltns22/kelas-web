const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 80;
const MAX_URL_LENGTH = 300;
const MAX_PAGE = 1000;

/**
 * Alamat dari data sekolah hanya dipakai bila http(s) dan bisa diurai.
 * Mencegah "javascript:" dan skema lain masuk ke href.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  const text = value?.trim() ?? '';
  if (text === '' || text.length > MAX_URL_LENGTH) return null;
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function isUuid(value: string | undefined): value is string {
  return value !== undefined && UUID.test(value);
}

export function isSlug(value: string | undefined): value is string {
  return value !== undefined && value.length <= MAX_SLUG_LENGTH && SLUG.test(value);
}

/** Nomor halaman dari query. Kosong berarti 1; selain bilangan bulat 1..1000 ditolak (null). */
export function parsePage(value: string | null): number | null {
  if (value === null || value === '') return 1;
  if (!/^\d{1,4}$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 && page <= MAX_PAGE ? page : null;
}

/** Isi aman untuk <script type="application/ld+json">: "<" tidak bisa menutup tag skrip. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
