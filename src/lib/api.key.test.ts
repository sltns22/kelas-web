import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApiClient } from './api.ts';
import { parseConfig } from './config.ts';

const SAMPLE_HOME = {
  school: { name: 'SD Contoh', level: 'SD', slug: 'sd-contoh' },
  settings: {
    tagline: '', heroTitle: '', heroSubtitle: '', heroMedia: null, address: '', phone: '', whatsapp: '', email: '',
    mapsUrl: '', facebookUrl: '', instagramUrl: '', youtubeUrl: '', ppdbOpen: false,
  },
  posts: [],
  albums: [],
  achievements: [],
};

function recordingFetch(): { fetchImpl: typeof fetch; seen: Headers[] } {
  const seen: Headers[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    seen.push(new Headers(init?.headers));
    return new Response(JSON.stringify(SAMPLE_HOME), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { fetchImpl, seen };
}

describe('kunci internal', () => {
  it('dikirim ke API bila diisi', async () => {
    const { fetchImpl, seen } = recordingFetch();
    const key = 'k'.repeat(40);
    await createApiClient({ apiUrl: 'http://api.test', schoolSlug: 'sd-contoh', internalApiKey: key, fetchImpl }).home();
    assert.equal(seen[0]?.get('x-internal-key'), key);
  });

  it('tidak dikirim bila kosong', async () => {
    const { fetchImpl, seen } = recordingFetch();
    await createApiClient({ apiUrl: 'http://api.test', schoolSlug: 'sd-contoh', fetchImpl }).home();
    assert.equal(seen[0]?.has('x-internal-key'), false);
  });

  it('konfigurasi menolak kunci terlalu pendek dan menerima yang cukup panjang', () => {
    assert.throws(() => parseConfig({ INTERNAL_API_KEY: 'pendek' }), /minimal 32/);
    assert.equal(parseConfig({ INTERNAL_API_KEY: 'k'.repeat(32) }).internalApiKey, 'k'.repeat(32));
    assert.equal(parseConfig({}).internalApiKey, undefined);
  });
});
