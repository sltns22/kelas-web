import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseConfig } from './config.ts';

describe('parseConfig', () => {
  test('bawaan untuk pengembangan', () => {
    assert.deepEqual(parseConfig({}), {
      schoolSlug: 'sd-negeri-demo',
      apiUrl: 'http://127.0.0.1:3000',
      appUrl: 'http://localhost:5173',
      siteUrl: 'http://localhost:4321',
      internalApiKey: undefined,
      listPageSize: undefined,
    });
  });

  test('garis miring di akhir dibuang dan nilai kosong memakai bawaan', () => {
    const config = parseConfig({ SITE_URL: 'https://sdn-demo.sch.id/', API_URL: '  ', LIST_PAGE_SIZE: '3' });
    assert.equal(config.siteUrl, 'https://sdn-demo.sch.id');
    assert.equal(config.apiUrl, 'http://127.0.0.1:3000');
    assert.equal(config.listPageSize, 3);
  });

  test('nilai salah membuat start gagal dengan pesan jelas', () => {
    assert.throws(() => parseConfig({ API_URL: 'ftp://api' }), /API_URL/);
    assert.throws(() => parseConfig({ SITE_URL: 'sekolah.sch.id' }), /SITE_URL/);
    assert.throws(() => parseConfig({ SCHOOL_SLUG: 'SD Demo' }), /SCHOOL_SLUG/);
    assert.throws(() => parseConfig({ LIST_PAGE_SIZE: '100' }), /LIST_PAGE_SIZE/);
  });
});
