import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { acceptsGzip, defaultCacheControl, isCompressible, securityHeaders } from './headers.ts';

describe('header keamanan', () => {
  test('CSP ketat hanya di produksi', () => {
    const prod = securityHeaders(true);
    const csp = prod['Content-Security-Policy'] ?? '';
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
    assert.equal(securityHeaders(false)['Content-Security-Policy'], undefined);
    assert.equal(prod['Referrer-Policy'], 'strict-origin-when-cross-origin');
    assert.equal(prod['X-Content-Type-Options'], 'nosniff');
  });
});

describe('cache dan kompresi', () => {
  test('cache bawaan per status', () => {
    assert.equal(defaultCacheControl(200), 'public, max-age=60, stale-while-revalidate=300');
    assert.equal(defaultCacheControl(404), 'public, max-age=60');
    assert.equal(defaultCacheControl(503), 'no-store');
  });

  test('Accept-Encoding', () => {
    assert.ok(acceptsGzip('gzip, deflate, br'));
    assert.ok(acceptsGzip('br;q=1.0, gzip;q=0.8'));
    assert.ok(!acceptsGzip('gzip;q=0'));
    assert.ok(!acceptsGzip('br'));
    assert.ok(!acceptsGzip(null));
  });

  test('jenis yang dikompres', () => {
    assert.ok(isCompressible('text/html; charset=utf-8'));
    assert.ok(isCompressible('application/rss+xml'));
    assert.ok(!isCompressible('image/webp'));
    assert.ok(!isCompressible(null));
  });
});
