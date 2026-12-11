import { defineMiddleware } from 'astro:middleware';
import { acceptsGzip, defaultCacheControl, isCompressible, securityHeaders } from './lib/headers.ts';

const SECURITY_HEADERS = securityHeaders(import.meta.env.PROD);

function shouldCompress(response: Response, headers: Headers, request: Request): boolean {
  return (
    response.body !== null &&
    request.method !== 'HEAD' &&
    !headers.has('Content-Encoding') &&
    isCompressible(headers.get('Content-Type')) &&
    acceptsGzip(request.headers.get('Accept-Encoding'))
  );
}

/**
 * Menambah header keamanan dan cache, lalu mengompres HTML/XML dengan gzip bila peramban mendukung.
 * Header disalin ke objek baru karena sebagian respons (misalnya pengalihan) tidak boleh diubah.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', defaultCacheControl(response.status));

  let body = response.body;
  if (body && shouldCompress(response, headers, context.request)) {
    body = body.pipeThrough(new CompressionStream('gzip'));
    headers.set('Content-Encoding', 'gzip');
    headers.delete('Content-Length');
    headers.append('Vary', 'Accept-Encoding');
  }
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
});
