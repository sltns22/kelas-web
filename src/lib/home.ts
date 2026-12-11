/**
 * Logika tampilan beranda yang tidak bergantung pada Astro: angka yang tampil, kartu PPDB, kutipan,
 * dan pemenggalan judul bagian. Semua dari data yang ada; tidak ada isi yang dikarang.
 */
import type { IconName } from '../components/icons.ts';
import { SCHOOL_TIME_ZONE } from './format.ts';
import { firstParagraph, parseBlocks, plainText, truncate } from './richtext.ts';
import type { Achievement, AlbumSummary, HomeStats, Staff } from './schemas.ts';

/** Pita angka hanya tampil bila paling sedikit tiga angka tersedia. */
export const MIN_STATS = 3;
const PPDB_ITEMS_PER_CARD = 4;
const MIN_MARQUEE_ITEMS = 3;

const yearInSchool = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: SCHOOL_TIME_ZONE });

/** Tahun sekarang menurut zona sekolah (WIB). */
export function currentYear(now: Date): number {
  return Number(yearInSchool.format(now));
}

/** "N tahun melayani": selisih tahun berdiri dengan tahun ini. Kosong, masa depan, atau 0 tahun: tidak tampil. */
export function yearsServing(foundedYear: number | null | undefined, now: Date): number | null {
  if (foundedYear === null || foundedYear === undefined) return null;
  const years = currentYear(now) - foundedYear;
  return years >= 1 ? years : null;
}

export interface StatItem {
  key: 'years' | 'students' | 'staff' | 'achievements' | 'albums';
  value: number;
  label: string;
  icon: IconName;
}

/**
 * Angka untuk pita angka, urut tampil. Angka 0 atau yang tidak tersedia disembunyikan.
 * Bila kurang dari tiga yang tersisa, tidak ada yang tampil (pita disembunyikan).
 */
export function pickStats(stats: HomeStats | undefined, foundedYear: number | null | undefined, now: Date): StatItem[] {
  if (!stats) return [];
  const candidates: { key: StatItem['key']; value: number | null; label: string; icon: IconName }[] = [
    { key: 'years', value: yearsServing(foundedYear, now), label: 'Tahun melayani', icon: 'sun' },
    { key: 'students', value: stats.students, label: 'Murid aktif', icon: 'backpack' },
    { key: 'staff', value: stats.staff, label: 'Guru dan tenaga kependidikan', icon: 'users' },
    { key: 'achievements', value: stats.achievements, label: 'Prestasi', icon: 'trophy' },
    { key: 'albums', value: stats.albums, label: 'Album kegiatan', icon: 'images' },
  ];
  const items = candidates.flatMap((c) => (c.value !== null && c.value > 0 ? [{ ...c, value: c.value }] : []));
  return items.length >= MIN_STATS ? items : [];
}

export interface PpdbCard {
  title: string;
  items: string[];
  /** Butir yang tidak muat di kartu; lengkapnya di halaman PPDB. */
  more: number;
}

export type PpdbCards = { kind: 'lists'; cards: [PpdbCard, PpdbCard] } | { kind: 'summary'; text: string };

/**
 * Dua kartu PPDB dari isi halaman PPDB: daftar butir pertama ("Syarat") dan kedua ("Cara mendaftar").
 * Judul kartu diambil dari judul bagian tepat di atas daftar bila ada. Isi yang tidak berbentuk dua daftar
 * menjadi satu ringkasan.
 */
export function ppdbCards(body: string, summaryLength: number): PpdbCards {
  const blocks = parseBlocks(body);
  const lists = blocks.flatMap((block, index) => {
    if (block.type !== 'list') return [];
    const previous = blocks[index - 1];
    return [{ items: block.items, heading: previous?.type === 'heading' ? previous.text : null }];
  });
  const [first, second] = lists;
  if (first && second) {
    const card = (list: typeof first, fallback: string): PpdbCard => ({
      title: list.heading ?? fallback,
      items: list.items.slice(0, PPDB_ITEMS_PER_CARD),
      more: Math.max(0, list.items.length - PPDB_ITEMS_PER_CARD),
    });
    return { kind: 'lists', cards: [card(first, 'Syarat pendaftaran'), card(second, 'Cara mendaftar')] };
  }
  return { kind: 'summary', text: firstParagraph(body, summaryLength) || truncate(plainText(body), summaryLength) };
}

/** Kalimat visi: paragraf setelah judul "Visi" bila ada, selain itu paragraf pertama. */
export function visionText(body: string, maxLength: number): string {
  const blocks = parseBlocks(body);
  const index = blocks.findIndex((block) => block.type === 'heading' && /visi/i.test(block.text));
  const next = index >= 0 ? blocks[index + 1] : undefined;
  if (next?.type === 'paragraph') return truncate(next.text.replace(/\n/g, ' '), maxLength);
  return firstParagraph(body, maxLength);
}

/** Kepala sekolah: profil guru pertama yang jabatannya "Kepala Sekolah". */
export function findPrincipal(staff: Staff[]): Staff | undefined {
  return staff.find((person) => /kepala\s+sekolah/i.test(person.position));
}

export interface MarqueeItem {
  text: string;
  icon: IconName;
}

/** Isi pita berjalan: judul kegiatan dan prestasi terbaru. Kurang dari tiga: pita tidak tampil. */
export function marqueeItems(albums: AlbumSummary[], achievements: Achievement[]): MarqueeItem[] {
  const items: MarqueeItem[] = [
    ...albums.map((album) => ({ text: album.title, icon: 'images' as const })),
    ...achievements.map((achievement) => ({ text: achievement.title, icon: 'trophy' as const })),
  ];
  return items.length >= MIN_MARQUEE_ITEMS ? items : [];
}

/**
 * Judul bagian dengan satu bagian yang diberi warna aksen: ["Kabar terbaru ", "dari sekolah", ""].
 * Bila bagian itu tidak ada di judul, seluruh judul polos.
 */
export function splitHighlight(title: string, highlight: string | undefined): [string, string, string] {
  if (!highlight) return [title, '', ''];
  const index = title.indexOf(highlight);
  if (index < 0) return [title, '', ''];
  return [title.slice(0, index), highlight, title.slice(index + highlight.length)];
}

/** Kelas jarak atas untuk deretan bergelombang di layar lebar: tepi tinggi, tengah rendah. */
export function waveOffsets(count: number): string[] {
  const patterns: Record<number, string[]> = {
    1: [''],
    2: ['', ''],
    3: ['', 'lg:mt-14', ''],
    4: ['', 'lg:mt-14', 'lg:mt-14', ''],
    5: ['', 'lg:mt-10', 'lg:mt-16', 'lg:mt-10', ''],
  };
  return patterns[count] ?? Array.from({ length: count }, () => '');
}
