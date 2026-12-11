import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TtlCache } from './cache.ts';

function clock(start = 0) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

describe('TtlCache', () => {
  test('nilai tersedia sampai masa berlaku habis', () => {
    const time = clock();
    const cache = new TtlCache<string>({ ttlMs: 60_000, maxEntries: 10, now: time.now });
    cache.set('a', 'satu');
    time.advance(59_999);
    assert.equal(cache.get('a'), 'satu');
    time.advance(1);
    assert.equal(cache.get('a'), undefined);
    assert.equal(cache.size, 0);
  });

  test('saat penuh, butir tertua dibuang', () => {
    const cache = new TtlCache<number>({ ttlMs: 1_000, maxEntries: 2 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.get('a'), undefined);
    assert.equal(cache.get('b'), 2);
    assert.equal(cache.get('c'), 3);
    assert.equal(cache.size, 2);
  });

  test('menulis ulang kunci memperbarui masa berlaku dan urutan', () => {
    const time = clock();
    const cache = new TtlCache<number>({ ttlMs: 100, maxEntries: 2, now: time.now });
    cache.set('a', 1);
    cache.set('b', 2);
    time.advance(50);
    cache.set('a', 10);
    cache.set('c', 3);
    assert.equal(cache.get('b'), undefined);
    time.advance(60);
    assert.equal(cache.get('a'), 10);
  });
});
