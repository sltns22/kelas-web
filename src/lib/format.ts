import { plainText } from './richtext.ts';

/** Zona sekolah. Waktu dari API dalam UTC; ditampilkan dalam WIB. */
export const SCHOOL_TIME_ZONE = 'Asia/Jakarta';
const WORDS_PER_MINUTE = 200;
const INDONESIA_CODE = '62';
const MIN_PHONE_DIGITS = 8;
const MAX_PHONE_DIGITS = 15;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const longDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: SCHOOL_TIME_ZONE,
});

const calendarDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * "2026-12-09T01:00:00.000Z" -> "9 Desember 2026" (WIB).
 * Tanggal tanpa jam ("2026-12-05") adalah tanggal kalender, jadi tidak digeser zona waktu.
 */
export function formatDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return DATE_ONLY.test(value) ? calendarDate.format(date) : longDate.format(date);
}

/** Tanggal untuk atribut datetime pada <time>. */
export function isoDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/** Perkiraan waktu baca, paling sedikit 1 menit. */
export function readingMinutes(text: string): number {
  const words = plainText(text).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Nomor telepon Indonesia menjadi format internasional tanpa tanda: "0812-3456" -> "628123456". */
export function internationalNumber(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = INDONESIA_CODE + digits.slice(1);
  else if (digits.startsWith('8')) digits = INDONESIA_CODE + digits;
  if (digits.length < MIN_PHONE_DIGITS || digits.length > MAX_PHONE_DIGITS) return null;
  return digits;
}

/** "6281200000000" -> "+62 812-0000-0000", lebih mudah dibaca daripada deretan angka. */
export function displayPhone(phone: string): string {
  const number = internationalNumber(phone);
  if (!number) return phone.trim();
  const local = number.slice(INDONESIA_CODE.length);
  const groups = [local.slice(0, 3), local.slice(3, 7), local.slice(7)].filter(Boolean);
  return `+${INDONESIA_CODE} ${groups.join('-')}`;
}

/** Tautan wa.me ke nomor sekolah, dengan pesan pembuka bila ada. */
export function whatsappLink(phone: string, message?: string): string | null {
  const number = internationalNumber(phone);
  if (!number) return null;
  return message ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : `https://wa.me/${number}`;
}

/** Tautan bagikan lewat WhatsApp: pengguna memilih sendiri penerimanya. */
export function whatsappShareLink(title: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;
}

/** Tautan tel: yang bisa langsung ditekan di HP. */
export function telLink(phone: string): string | null {
  const number = internationalNumber(phone);
  return number ? `tel:+${number}` : null;
}

/** Dua huruf awal nama untuk avatar. Gelar setelah koma diabaikan: "Ratna Wulandari, S.Pd." -> "RW". */
export function initials(name: string): string {
  const [base = ''] = name.split(',');
  const words = base
    .replace(/^(dr|drs|dra|ir|hj|h)\.?\s+/i, '')
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w));
  const letters = words.slice(0, 2).map((w) => (w.match(/\p{L}/u)?.[0] ?? '').toUpperCase());
  return letters.join('') || '?';
}

/** Indeks warna yang tetap untuk satu nama, agar avatar inisial tidak berganti warna. */
export function colorIndex(text: string, count: number): number {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return hash % count;
}
