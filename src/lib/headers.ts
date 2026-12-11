/**
 * Header keamanan dan cache untuk semua respons halaman.
 * CSP ketat: skrip dan gaya hanya dari berkas sendiri, gambar hanya dari asal sendiri (/media/*).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const PAGE_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
export const NOT_FOUND_CACHE_CONTROL = 'public, max-age=60';
export const NO_STORE = 'no-store';

const COMPRESSIBLE = /^(text\/|application\/(json|xml|rss\+xml|ld\+json)|image\/svg\+xml)/;
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;

/**
 * Dev memakai skrip dan gaya sisipan dari Vite, jadi CSP hanya dipasang di build produksi.
 */
export function securityHeaders(production: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (production) headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY;
  return headers;
}

/** Cache bawaan bila rute tidak mengatur sendiri. Galat tidak disimpan agar cepat pulih. */
export function defaultCacheControl(status: number): string {
  if (status === HTTP_OK) return PAGE_CACHE_CONTROL;
  if (status === HTTP_NOT_FOUND) return NOT_FOUND_CACHE_CONTROL;
  return NO_STORE;
}

export function acceptsGzip(acceptEncoding: string | null): boolean {
  if (!acceptEncoding) return false;
  return acceptEncoding.split(',').some((part) => {
    const [name = '', ...params] = part.trim().toLowerCase().split(';');
    const q = params.find((p) => p.trim().startsWith('q='));
    return (name === 'gzip' || name === '*') && (q === undefined || Number(q.trim().slice(2)) > 0);
  });
}

export function isCompressible(contentType: string | null): boolean {
  return contentType !== null && COMPRESSIBLE.test(contentType);
}
