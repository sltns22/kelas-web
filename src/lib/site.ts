import type { IconName } from '../components/icons.ts';
import { displayPhone, telLink, whatsappLink } from './format.ts';
import type { PostKind, Settings } from './schemas.ts';
import { safeHttpUrl } from './security.ts';

export interface NavItem {
  href: string;
  label: string;
}

/** Menu utama. Visi dan misi dicapai dari halaman profil dan kaki halaman. */
export const MAIN_NAV: NavItem[] = [
  { href: '/profil', label: 'Profil' },
  { href: '/berita', label: 'Berita' },
  { href: '/kegiatan', label: 'Kegiatan' },
  { href: '/guru', label: 'Guru' },
  { href: '/prestasi', label: 'Prestasi' },
  { href: '/ppdb', label: 'PPDB' },
  { href: '/kontak', label: 'Kontak' },
];

const LEVEL_NAMES: Record<string, string> = {
  TK: 'Taman Kanak-kanak',
  SD: 'Sekolah Dasar',
  MI: 'Madrasah Ibtidaiyah',
  SMP: 'Sekolah Menengah Pertama',
  MTS: 'Madrasah Tsanawiyah',
  SMA: 'Sekolah Menengah Atas',
  SMK: 'Sekolah Menengah Kejuruan',
};

export function levelName(level: string): string {
  return LEVEL_NAMES[level.trim().toUpperCase()] ?? level;
}

export const POST_KIND_LABEL: Record<PostKind, string> = { berita: 'Berita', pengumuman: 'Pengumuman' };

/** Menu aktif untuk rute sekarang: /berita/abc tetap menandai "Berita". */
export function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`) || (href === '/profil' && pathname === '/visi-misi');
}

export interface ContactLink {
  label: string;
  value: string;
  href: string;
  icon: IconName;
  external: boolean;
}

export interface Contact {
  address: string;
  mapsUrl: string | null;
  channels: ContactLink[];
  socials: ContactLink[];
  whatsappHref: string | null;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** "https://www.instagram.com/sdn/" -> "instagram.com/sdn": cukup untuk dikenali tanpa skema. */
export function readableUrl(href: string): string {
  const url = new URL(href);
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`;
}

/** Semua cara menghubungi sekolah yang terisi dan aman ditautkan. Yang kosong tidak ikut. */
export function contactOf(settings: Settings, schoolName: string): Contact {
  const channels: ContactLink[] = [];
  const whatsappHref = whatsappLink(settings.whatsapp, `Halo ${schoolName}, saya ingin bertanya.`);
  const tel = telLink(settings.phone);
  if (tel) channels.push({ label: 'Telepon', value: settings.phone.trim(), href: tel, icon: 'phone', external: false });
  if (whatsappHref) {
    channels.push({ label: 'WhatsApp', value: displayPhone(settings.whatsapp), href: whatsappHref, icon: 'whatsapp', external: true });
  }
  const email = settings.email.trim();
  if (EMAIL.test(email)) channels.push({ label: 'Email', value: email, href: `mailto:${email}`, icon: 'mail', external: false });

  const socialSources: [string, string, IconName][] = [
    ['Instagram', settings.instagramUrl, 'instagram'],
    ['Facebook', settings.facebookUrl, 'facebook'],
    ['YouTube', settings.youtubeUrl, 'youtube'],
  ];
  const socials = socialSources.flatMap(([label, url, icon]) => {
    const href = safeHttpUrl(url);
    return href ? [{ label, value: readableUrl(href), href, icon, external: true }] : [];
  });

  return { address: settings.address.trim(), mapsUrl: safeHttpUrl(settings.mapsUrl), channels, socials, whatsappHref };
}

/** Nomor halaman yang ditampilkan: awal, akhir, dan tetangga halaman sekarang; sisanya "gap". */
export function pageWindow(current: number, total: number): (number | 'gap')[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];
  for (const page of sorted) {
    const previous = result.at(-1);
    if (typeof previous === 'number' && page - previous === 2) result.push(previous + 1);
    else if (typeof previous === 'number' && page - previous > 2) result.push('gap');
    result.push(page);
  }
  return result;
}

/** Pesan WhatsApp untuk pertanyaan pendaftaran. */
export function ppdbWhatsapp(settings: Settings, schoolName: string): string | null {
  return whatsappLink(settings.whatsapp, `Halo ${schoolName}, saya ingin bertanya tentang pendaftaran murid baru.`);
}
