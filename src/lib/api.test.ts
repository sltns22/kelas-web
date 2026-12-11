import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ApiNotFoundError, ApiUnavailableError, createApiClient } from './api.ts';
import { TtlCache } from './cache.ts';

const siteInfo = {
  school: { name: 'SD Negeri Demo', level: 'SD', slug: 'sd-negeri-demo' },
  settings: {
    tagline: '',
    heroTitle: '',
    heroSubtitle: '',
    heroMedia: null,
    address: '',
    phone: '',
    whatsapp: '',
    email: '',
    mapsUrl: '',
    facebookUrl: '',
    instagramUrl: '',
    youtubeUrl: '',
    ppdbOpen: false,
  },
};

function fakeFetch(respond: (url: string) => Response | Promise<Response>) {
  const calls: string[] = [];
  const impl = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    return respond(url);
  }) as typeof fetch;
  return { impl, calls };
}

const client = (fetchImpl: typeof fetch, timeoutMs = 1_000) =>
  createApiClient({
    apiUrl: 'http://api.test',
    schoolSlug: 'sd-negeri-demo',
    timeoutMs,
    fetchImpl,
    cache: new TtlCache({ ttlMs: 60_000, maxEntries: 10 }),
  });

describe('klien API', () => {
  test('memanggil alamat yang benar dan menyimpan ke cache', async () => {
    const fetcher = fakeFetch(() => Response.json(siteInfo));
    const api = client(fetcher.impl);
    const first = await api.site();
    const second = await api.site();
    assert.equal(first.school.name, 'SD Negeri Demo');
    assert.equal(second, first);
    assert.deepEqual(fetcher.calls, ['http://api.test/api/public/schools/sd-negeri-demo']);
  });

  test('parameter daftar ikut dalam alamat', async () => {
    const fetcher = fakeFetch(() => Response.json({ items: [], total: 0, page: 2, pageSize: 9 }));
    await client(fetcher.impl).posts({ page: 2, pageSize: 9, kind: 'pengumuman' });
    assert.deepEqual(fetcher.calls, ['http://api.test/api/public/schools/sd-negeri-demo/posts?page=2&pageSize=9&kind=pengumuman']);
  });

  test('slug di-encode', async () => {
    const fetcher = fakeFetch(() => new Response('{}', { status: 404 }));
    await assert.rejects(client(fetcher.impl).post('a/../b'), ApiNotFoundError);
    assert.deepEqual(fetcher.calls, ['http://api.test/api/public/schools/sd-negeri-demo/posts/a%2F..%2Fb']);
  });

  test('404 menjadi ApiNotFoundError', async () => {
    const fetcher = fakeFetch(() => new Response('{"message":"Sekolah tidak ditemukan"}', { status: 404 }));
    await assert.rejects(client(fetcher.impl).site(), ApiNotFoundError);
  });

  test('galat server menjadi ApiUnavailableError dan tidak disimpan', async () => {
    const fetcher = fakeFetch(() => new Response('boom', { status: 500 }));
    const api = client(fetcher.impl);
    await assert.rejects(api.site(), ApiUnavailableError);
    await assert.rejects(api.site(), ApiUnavailableError);
    assert.equal(fetcher.calls.length, 2);
  });

  test('jaringan putus menjadi ApiUnavailableError', async () => {
    const fetcher = fakeFetch(() => {
      throw new TypeError('fetch failed');
    });
    await assert.rejects(client(fetcher.impl).site(), ApiUnavailableError);
  });

  test('jawaban di luar kontrak menjadi ApiUnavailableError', async () => {
    const fetcher = fakeFetch(() => Response.json({ school: { name: 1 } }));
    await assert.rejects(client(fetcher.impl).site(), ApiUnavailableError);
  });

  test('API lambat dihentikan oleh batas waktu', async () => {
    const slow = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as typeof fetch;
    const started = Date.now();
    await assert.rejects(client(slow, 50).site(), ApiUnavailableError);
    assert.ok(Date.now() - started < 1_000);
  });

  test('alamat API yang tidak bisa dihubungi menjadi ApiUnavailableError', async () => {
    const api = createApiClient({ apiUrl: 'http://127.0.0.1:9', schoolSlug: 'sd-negeri-demo', timeoutMs: 2_000 });
    await assert.rejects(api.home(), ApiUnavailableError);
  });
});
