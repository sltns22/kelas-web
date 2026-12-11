import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Settings } from './schemas.ts';
import { contactOf, isActive, levelName, pageWindow, readableUrl } from './site.ts';

const empty: Settings = {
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
};

describe('kontak', () => {
  test('kontak kosong disembunyikan', () => {
    const contact = contactOf(empty, 'SD');
    assert.deepEqual(contact.channels, []);
    assert.deepEqual(contact.socials, []);
    assert.equal(contact.mapsUrl, null);
    assert.equal(contact.whatsappHref, null);
  });

  test('tautan dari data hanya http(s)', () => {
    const contact = contactOf(
      { ...empty, mapsUrl: 'javascript:alert(1)', instagramUrl: 'https://instagram.com/sd', facebookUrl: 'ftp://x' },
      'SD',
    );
    assert.equal(contact.mapsUrl, null);
    assert.deepEqual(
      contact.socials.map((s) => s.href),
      ['https://instagram.com/sd'],
    );
  });

  test('telepon, WhatsApp, dan email', () => {
    const contact = contactOf({ ...empty, phone: '0812-0000-0000', whatsapp: '6281200000000', email: 'sd@contoh.sch.id' }, 'SD Demo');
    assert.deepEqual(
      contact.channels.map((c) => c.href),
      ['tel:+6281200000000', 'https://wa.me/6281200000000?text=Halo%20SD%20Demo%2C%20saya%20ingin%20bertanya.', 'mailto:sd@contoh.sch.id'],
    );
  });

  test('email rusak tidak ditautkan', () => {
    assert.deepEqual(contactOf({ ...empty, email: 'bukan email' }, 'SD').channels, []);
  });
});

describe('navigasi', () => {
  test('menu aktif', () => {
    assert.ok(isActive('/berita/panen', '/berita'));
    assert.ok(isActive('/visi-misi', '/profil'));
    assert.ok(!isActive('/beritaku', '/berita'));
    assert.ok(isActive('/', '/'));
    assert.ok(!isActive('/guru', '/'));
  });

  test('alamat media sosial yang mudah dibaca', () => {
    assert.equal(readableUrl('https://www.instagram.com/sdn/'), 'instagram.com/sdn');
    assert.equal(readableUrl('https://facebook.com'), 'facebook.com');
  });

  test('nama jenjang', () => {
    assert.equal(levelName('SD'), 'Sekolah Dasar');
    assert.equal(levelName('Lainnya'), 'Lainnya');
  });

  test('jendela nomor halaman', () => {
    assert.deepEqual(pageWindow(1, 1), [1]);
    assert.deepEqual(pageWindow(1, 3), [1, 2, 3]);
    assert.deepEqual(pageWindow(5, 10), [1, 'gap', 4, 5, 6, 'gap', 10]);
    assert.deepEqual(pageWindow(3, 10), [1, 2, 3, 4, 'gap', 10]);
    assert.deepEqual(pageWindow(10, 10), [1, 'gap', 9, 10]);
  });
});
