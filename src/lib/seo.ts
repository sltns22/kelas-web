import { escapeXml, safeHttpUrl } from './security.ts';
import type { MediaRef, PostDetail, School, Settings } from './schemas.ts';

export const DEFAULT_OG_IMAGE = '/og-image.png';

/** Alamat gambar selalu satu asal dengan website. Di produksi Caddy meneruskan /media/* ke API. */
export function mediaPath(media: Pick<MediaRef, 'id'>): string {
  return `/media/${media.id}`;
}

export function absoluteUrl(siteUrl: string, path: string): string {
  return new URL(path, `${siteUrl}/`).href;
}

/** Nama yang dicari orang tua: "SD Negeri Demo". */
export function schoolJsonLd(school: School, settings: Settings, siteUrl: string): Record<string, unknown> {
  const sameAs = [settings.facebookUrl, settings.instagramUrl, settings.youtubeUrl]
    .map((url) => safeHttpUrl(url))
    .filter((url): url is string => url !== null);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['School', 'EducationalOrganization'],
    name: school.name,
    url: absoluteUrl(siteUrl, '/'),
    logo: absoluteUrl(siteUrl, '/icon-512.png'),
  };
  if (settings.tagline) data['description'] = settings.tagline;
  if (settings.heroMedia) data['image'] = absoluteUrl(siteUrl, mediaPath(settings.heroMedia));
  if (settings.address) data['address'] = { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'ID' };
  if (settings.phone) data['telephone'] = settings.phone;
  if (settings.email) data['email'] = settings.email;
  if (sameAs.length > 0) data['sameAs'] = sameAs;
  return data;
}

export function newsArticleJsonLd(post: PostDetail, school: School, siteUrl: string): Record<string, unknown> {
  const url = absoluteUrl(siteUrl, `/berita/${post.slug}`);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    mainEntityOfPage: url,
    url,
    dateModified: post.updatedAt,
    author: { '@type': 'Organization', name: school.name, url: absoluteUrl(siteUrl, '/') },
    publisher: {
      '@type': 'Organization',
      name: school.name,
      logo: { '@type': 'ImageObject', url: absoluteUrl(siteUrl, '/icon-512.png') },
    },
  };
  if (post.publishedAt) data['datePublished'] = post.publishedAt;
  if (post.excerpt) data['description'] = post.excerpt;
  if (post.cover) data['image'] = [absoluteUrl(siteUrl, mediaPath(post.cover))];
  return data;
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string | null;
}

export function sitemapXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `<url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

export interface FeedItem {
  title: string;
  link: string;
  description: string;
  publishedAt: string | null;
  category: string;
}

export interface Feed {
  title: string;
  description: string;
  link: string;
  selfLink: string;
  items: FeedItem[];
}

export function rssXml(feed: Feed): string {
  const items = feed.items
    .map((item) => {
      const date = item.publishedAt ? `<pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate>` : '';
      return (
        `<item><title>${escapeXml(item.title)}</title><link>${escapeXml(item.link)}</link>` +
        `<guid isPermaLink="true">${escapeXml(item.link)}</guid>${date}` +
        `<category>${escapeXml(item.category)}</category><description>${escapeXml(item.description)}</description></item>`
      );
    })
    .join('');
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>` +
    `<title>${escapeXml(feed.title)}</title><link>${escapeXml(feed.link)}</link>` +
    `<description>${escapeXml(feed.description)}</description><language>id</language>` +
    `<atom:link href="${escapeXml(feed.selfLink)}" rel="self" type="application/rss+xml"/>${items}</channel></rss>\n`
  );
}
