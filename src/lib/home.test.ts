import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  currentYear,
  findPrincipal,
  marqueeItems,
  pickStats,
  ppdbCards,
  splitHighlight,
  visionText,
  waveOffsets,
  yearsServing,
} from './home.ts';
import type { Achievement, AlbumSummary, Staff } from './schemas.ts';

// 31 Desember 2026 pukul 18.00 UTC sudah 1 Januari 2027 di WIB.
const NEW_YEAR_WIB = new Date('2026-12-31T18:00:00Z');
const MID_2026 = new Date('2026-06-15T05:00:00Z');
const full = { students: 14, staff: 5, achievements: 3, albums: 3, posts: 4 };

describe('tahun melayani', () => {
  test('tahun mengikuti zona sekolah', () => {
    assert.equal(currentYear(MID_2026), 2026);
    assert.equal(currentYear(NEW_YEAR_WIB), 2027);
  });

  test('selisih tahun berdiri dan tahun ini', () => {
    assert.equal(yearsServing(1982, MID_2026), 44);
    assert.equal(yearsServing(1982, NEW_YEAR_WIB), 45);
  });

  test('kosong, tahun ini, atau masa depan tidak ditampilkan', () => {
    assert.equal(yearsServing(null, MID_2026), null);
    assert.equal(yearsServing(undefined, MID_2026), null);
    assert.equal(yearsServing(2026, MID_2026), null);
    assert.equal(yearsServing(2030, MID_2026), null);
  });
});

describe('angka yang tampil', () => {
  test('lima angka bila semua tersedia, urut tahun, murid, guru, prestasi, album', () => {
    const items = pickStats(full, 1982, MID_2026);
    assert.deepEqual(
      items.map((i) => [i.key, i.value]),
      [
        ['years', 44],
        ['students', 14],
        ['staff', 5],
        ['achievements', 3],
        ['albums', 3],
      ],
    );
  });

  test('angka 0 dan tahun kosong disembunyikan', () => {
    const items = pickStats({ ...full, achievements: 0 }, null, MID_2026);
    assert.deepEqual(
      items.map((i) => i.key),
      ['students', 'staff', 'albums'],
    );
  });

  test('kurang dari tiga angka: pita tidak tampil', () => {
    assert.deepEqual(pickStats({ students: 1, staff: 0, achievements: 0, albums: 0, posts: 0 }, null, MID_2026), []);
    assert.deepEqual(pickStats({ students: 1, staff: 2, achievements: 0, albums: 0, posts: 9 }, null, MID_2026), []);
    assert.equal(pickStats({ students: 1, staff: 2, achievements: 0, albums: 0, posts: 0 }, 2000, MID_2026).length, 3);
  });

  test('API lama tanpa angka: pita tidak tampil', () => {
    assert.deepEqual(pickStats(undefined, 1982, MID_2026), []);
  });

  test('jumlah berita tidak ikut pita', () => {
    assert.ok(!pickStats(full, 1982, MID_2026).some((i) => i.label.toLowerCase().includes('berita')));
  });
});

describe('kartu PPDB', () => {
  const PPDB = `Pendaftaran murid baru kelas 1 dibuka setiap awal tahun ajaran.

## Syarat
- Usia 7 tahun pada 1 Juli.
- Akta kelahiran.
- Kartu keluarga.
- Pas foto.
- Surat sehat.

## Cara mendaftar
- Datang ke sekolah.
- Isi formulir.`;

  test('dua daftar pertama menjadi dua kartu, judul dari judul bagian', () => {
    const result = ppdbCards(PPDB, 200);
    assert.equal(result.kind, 'lists');
    if (result.kind !== 'lists') return;
    const [first, second] = result.cards;
    assert.equal(first.title, 'Syarat');
    assert.deepEqual(first.items, ['Usia 7 tahun pada 1 Juli.', 'Akta kelahiran.', 'Kartu keluarga.', 'Pas foto.']);
    assert.equal(first.more, 1);
    assert.equal(second.title, 'Cara mendaftar');
    assert.equal(second.more, 0);
  });

  test('daftar tanpa judul memakai judul bawaan', () => {
    const result = ppdbCards('- Akta\n- KK\n\nCatatan.\n\n- Datang\n- Isi formulir', 200);
    assert.equal(result.kind, 'lists');
    if (result.kind === 'lists') assert.deepEqual(result.cards.map((c) => c.title), ['Syarat pendaftaran', 'Cara mendaftar']);
  });

  test('isi yang bukan dua daftar menjadi ringkasan', () => {
    assert.deepEqual(ppdbCards('Pendaftaran dibuka Juni.\n\n- Akta', 200), { kind: 'summary', text: 'Pendaftaran dibuka Juni.' });
    assert.deepEqual(ppdbCards('', 200), { kind: 'summary', text: '' });
    assert.deepEqual(ppdbCards('## Syarat\n- Akta\n- KK', 200), { kind: 'summary', text: 'Syarat Akta KK' });
  });
});

describe('visi, kepala sekolah, pita berjalan', () => {
  test('visi dari paragraf setelah judul Visi', () => {
    assert.equal(visionText('## Visi\nMurid beriman dan cerdas.\n\n## Misi\n- Belajar', 200), 'Murid beriman dan cerdas.');
    assert.equal(visionText('Sekolah yang ramah anak.', 200), 'Sekolah yang ramah anak.');
    assert.equal(visionText('', 200), '');
  });

  test('kepala sekolah: jabatan Kepala Sekolah pertama', () => {
    const person = (name: string, position: string): Staff => ({ id: crypto.randomUUID(), name, position, bio: '', photo: null });
    const staff = [person('A', 'Guru Kelas 1'), person('B', 'Kepala Sekolah'), person('C', 'Wakil Kepala Sekolah')];
    assert.equal(findPrincipal(staff)?.name, 'B');
    assert.equal(findPrincipal([person('A', 'Guru')]), undefined);
  });

  test('pita berjalan dari judul kegiatan dan prestasi, minimal tiga', () => {
    const album = (title: string) => ({ title }) as AlbumSummary;
    const achievement = (title: string) => ({ title }) as Achievement;
    assert.deepEqual(
      marqueeItems([album('Upacara')], [achievement('Juara 1'), achievement('Adiwiyata')]).map((i) => [i.text, i.icon]),
      [
        ['Upacara', 'images'],
        ['Juara 1', 'trophy'],
        ['Adiwiyata', 'trophy'],
      ],
    );
    assert.deepEqual(marqueeItems([album('Upacara')], [achievement('Juara 1')]), []);
  });
});

describe('judul bagian', () => {
  test('bagian aksen dipenggal dari judul', () => {
    assert.deepEqual(splitHighlight('Kabar terbaru dari sekolah', 'dari sekolah'), ['Kabar terbaru ', 'dari sekolah', '']);
    assert.deepEqual(splitHighlight('Pendaftaran murid baru', 'Pendaftaran'), ['', 'Pendaftaran', ' murid baru']);
  });

  test('tanpa aksen atau aksen tidak ada di judul: judul polos', () => {
    assert.deepEqual(splitHighlight('Prestasi', undefined), ['Prestasi', '', '']);
    assert.deepEqual(splitHighlight('Prestasi', 'Guru'), ['Prestasi', '', '']);
  });

  test('jarak gelombang: tepi tinggi, tengah rendah', () => {
    assert.deepEqual(waveOffsets(4), ['', 'lg:mt-14', 'lg:mt-14', '']);
    assert.equal(waveOffsets(5)[2], 'lg:mt-16');
    assert.equal(waveOffsets(7).length, 7);
  });
});
