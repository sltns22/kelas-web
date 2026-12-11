import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { firstParagraph, parseBlocks, plainText, truncate } from './richtext.ts';

describe('parseBlocks', () => {
  test('judul, daftar, dan paragraf', () => {
    const blocks = parseBlocks('Pembuka.\n\n## Syarat\n- Akta\n- KK\n\nPenutup.');
    assert.deepEqual(blocks, [
      { type: 'paragraph', text: 'Pembuka.' },
      { type: 'heading', text: 'Syarat' },
      { type: 'list', items: ['Akta', 'KK'] },
      { type: 'paragraph', text: 'Penutup.' },
    ]);
  });

  test('baris baru di dalam paragraf dipertahankan', () => {
    assert.deepEqual(parseBlocks('Baris satu\nBaris dua'), [{ type: 'paragraph', text: 'Baris satu\nBaris dua' }]);
  });

  test('daftar langsung setelah paragraf memisahkan blok', () => {
    assert.deepEqual(parseBlocks('Bawa:\n- Akta\nTerima kasih'), [
      { type: 'paragraph', text: 'Bawa:' },
      { type: 'list', items: ['Akta'] },
      { type: 'paragraph', text: 'Terima kasih' },
    ]);
  });

  test('"#1" dan "-5" tetap teks biasa', () => {
    assert.deepEqual(parseBlocks('#1 di kelas\n-5 derajat'), [{ type: 'paragraph', text: '#1 di kelas\n-5 derajat' }]);
  });

  test('tanda tanpa isi diabaikan', () => {
    assert.deepEqual(parseBlocks('##\n-\nIsi'), [{ type: 'paragraph', text: 'Isi' }]);
  });

  test('CRLF dan spasi berlebih', () => {
    assert.deepEqual(parseBlocks('  ## Visi  \r\n\r\n  Teks  '), [
      { type: 'heading', text: 'Visi' },
      { type: 'paragraph', text: 'Teks' },
    ]);
  });

  test('HTML tetap menjadi teks (dirender dengan escape oleh Astro)', () => {
    assert.deepEqual(parseBlocks('<script>alert(1)</script>'), [{ type: 'paragraph', text: '<script>alert(1)</script>' }]);
  });

  test('teks kosong', () => {
    assert.deepEqual(parseBlocks(''), []);
  });
});

describe('plainText dan ringkasan', () => {
  test('tanda format dibuang', () => {
    assert.equal(plainText('## Judul\n- satu\n- dua\n\nAkhir'), 'Judul satu dua Akhir');
  });

  test('paragraf pertama', () => {
    assert.equal(firstParagraph('## Judul\nIsi pertama.\n\nIsi kedua.', 100), 'Isi pertama.');
    assert.equal(firstParagraph('## Hanya judul', 100), '');
  });

  test('potong di batas kata', () => {
    assert.equal(truncate('Sekolah ramah anak di desa', 14), 'Sekolah ramah…');
    assert.equal(truncate('Pendek', 14), 'Pendek');
  });
});
