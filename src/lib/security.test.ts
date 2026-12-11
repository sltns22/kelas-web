import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { escapeXml, isSlug, isUuid, jsonForScript, parsePage, safeHttpUrl } from './security.ts';

describe('safeHttpUrl', () => {
  test('http dan https diterima', () => {
    assert.equal(safeHttpUrl('https://instagram.com/sekolah'), 'https://instagram.com/sekolah');
    assert.equal(safeHttpUrl('  http://maps.google.com/?q=SD  '), 'http://maps.google.com/?q=SD');
  });

  test('skema berbahaya dan teks rusak ditolak', () => {
    assert.equal(safeHttpUrl('javascript:alert(1)'), null);
    assert.equal(safeHttpUrl('JAVASCRIPT:alert(1)'), null);
    assert.equal(safeHttpUrl('data:text/html,<b>x</b>'), null);
    assert.equal(safeHttpUrl('//evil.example'), null);
    assert.equal(safeHttpUrl('instagram.com/sekolah'), null);
    assert.equal(safeHttpUrl(''), null);
    assert.equal(safeHttpUrl(null), null);
    assert.equal(safeHttpUrl(`https://a.id/${'x'.repeat(400)}`), null);
  });
});

describe('validasi parameter', () => {
  test('UUID', () => {
    assert.ok(isUuid('291cc2d6-9162-41c5-bb1a-d64030e878b1'));
    assert.ok(!isUuid('291cc2d6-9162-41c5-bb1a'));
    assert.ok(!isUuid('../../etc/passwd'));
    assert.ok(!isUuid(undefined));
  });

  test('slug', () => {
    assert.ok(isSlug('panen-sayur-2'));
    assert.ok(!isSlug('Panen Sayur'));
    assert.ok(!isSlug('a/../b'));
    assert.ok(!isSlug('x'.repeat(81)));
  });

  test('nomor halaman', () => {
    assert.equal(parsePage(null), 1);
    assert.equal(parsePage(''), 1);
    assert.equal(parsePage('2'), 2);
    assert.equal(parsePage('0'), null);
    assert.equal(parsePage('1001'), null);
    assert.equal(parsePage('2.5'), null);
    assert.equal(parsePage('-1'), null);
    assert.equal(parsePage('1e3'), null);
  });
});

describe('keluaran aman', () => {
  test('JSON-LD tidak bisa menutup tag skrip', () => {
    const out = jsonForScript({ name: '</script><script>alert(1)</script>' });
    assert.ok(!out.includes('</script>'));
    assert.deepEqual(JSON.parse(out), { name: '</script><script>alert(1)</script>' });
  });

  test('escape XML', () => {
    assert.equal(escapeXml(`<a href="x">Tom & 'Jerry'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &apos;Jerry&apos;&lt;/a&gt;');
  });
});
