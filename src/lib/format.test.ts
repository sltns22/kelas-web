import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  colorIndex,
  displayPhone,
  formatDate,
  initials,
  internationalNumber,
  readingMinutes,
  telLink,
  whatsappLink,
  whatsappShareLink,
} from './format.ts';

describe('formatDate', () => {
  test('tanggal Indonesia dalam WIB', () => {
    assert.equal(formatDate('2026-12-09T01:00:00.000Z'), '9 Desember 2026');
  });

  test('pergantian hari mengikuti WIB, bukan UTC', () => {
    assert.equal(formatDate('2026-12-31T18:00:00.000Z'), '1 Januari 2027');
  });

  test('tanggal kalender tidak digeser zona', () => {
    assert.equal(formatDate('2026-08-17'), '17 Agustus 2026');
  });

  test('kosong atau rusak menjadi teks kosong', () => {
    assert.equal(formatDate(null), '');
    assert.equal(formatDate('bukan tanggal'), '');
  });
});

describe('readingMinutes', () => {
  test('paling sedikit satu menit', () => {
    assert.equal(readingMinutes(''), 1);
    assert.equal(readingMinutes('Dua kata'), 1);
  });

  test('sekitar 200 kata per menit', () => {
    assert.equal(readingMinutes(Array.from({ length: 600 }, () => 'kata').join(' ')), 3);
  });
});

describe('nomor telepon dan WhatsApp', () => {
  test('nomor lokal menjadi 62', () => {
    assert.equal(internationalNumber('0812-3456-7890'), '6281234567890');
    assert.equal(internationalNumber('+62 812 3456 7890'), '6281234567890');
    assert.equal(internationalNumber('6281234567890'), '6281234567890');
    assert.equal(internationalNumber('812 3456 7890'), '6281234567890');
  });

  test('nomor terlalu pendek ditolak', () => {
    assert.equal(internationalNumber('123'), null);
    assert.equal(internationalNumber(''), null);
    assert.equal(whatsappLink(''), null);
    assert.equal(telLink('-'), null);
  });

  test('wa.me dengan pesan ter-encode', () => {
    assert.equal(whatsappLink('0812-0000-0000'), 'https://wa.me/6281200000000');
    assert.equal(whatsappLink('0812-0000-0000', 'Halo & salam?'), 'https://wa.me/6281200000000?text=Halo%20%26%20salam%3F');
  });

  test('tautan bagikan memuat judul dan alamat', () => {
    assert.equal(
      whatsappShareLink('Panen sayur', 'https://sekolah.sch.id/berita/panen'),
      'https://wa.me/?text=Panen%20sayur%0Ahttps%3A%2F%2Fsekolah.sch.id%2Fberita%2Fpanen',
    );
  });

  test('nomor tampil dikelompokkan', () => {
    assert.equal(displayPhone('6281200000000'), '+62 812-0000-0000');
    assert.equal(displayPhone('0812-3456-789'), '+62 812-3456-789');
    assert.equal(displayPhone('12'), '12');
  });

  test('tel: memakai format internasional', () => {
    assert.equal(telLink('0812-0000-0000'), 'tel:+6281200000000');
  });
});

describe('inisial avatar', () => {
  test('gelar diabaikan', () => {
    assert.equal(initials('Ratna Wulandari, S.Pd.'), 'RW');
    assert.equal(initials('Dr. Budi Santoso, M.Pd.'), 'BS');
    assert.equal(initials('dewi'), 'D');
    assert.equal(initials(''), '?');
  });

  test('warna tetap untuk nama yang sama', () => {
    assert.equal(colorIndex('Sari', 4), colorIndex('Sari', 4));
    assert.ok(colorIndex('Sari', 4) >= 0 && colorIndex('Sari', 4) < 4);
  });
});
