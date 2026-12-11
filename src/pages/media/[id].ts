import type { APIRoute } from 'astro';
import { config } from '../../lib/config.ts';
import { isUuid } from '../../lib/security.ts';

/**
 * Meneruskan gambar dari API publik agar satu asal dengan website.
 * Di produksi Caddy melayani /media/* langsung dari API; rute ini untuk dev dan cadangan.
 */
const MEDIA_TIMEOUT_MS = 10_000;
const MEDIA_CACHE_CONTROL = 'public, max-age=3600';
const IMAGE_TYPE = /^image\/(png|jpeg|webp|gif|avif)$/;

const status = (code: number) => new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } });

export const GET: APIRoute = async ({ params }) => {
  if (!isUuid(params.id)) return status(404);
  let upstream: Response;
  try {
    upstream = await fetch(`${config.apiUrl}/api/public/media/${params.id}`, {
      headers: config.internalApiKey ? { 'x-internal-key': config.internalApiKey } : {},
      signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
    });
  } catch {
    return status(503);
  }
  if (upstream.status === 404 || upstream.status === 400) return status(404);
  const contentType = upstream.headers.get('Content-Type')?.split(';')[0]?.trim() ?? '';
  if (!upstream.ok || !upstream.body || !IMAGE_TYPE.test(contentType)) {
    await upstream.body?.cancel();
    return status(502);
  }
  const headers = new Headers({ 'Content-Type': contentType, 'Cache-Control': MEDIA_CACHE_CONTROL });
  const length = upstream.headers.get('Content-Length');
  if (length) headers.set('Content-Length', length);
  return new Response(upstream.body, { status: 200, headers });
};
