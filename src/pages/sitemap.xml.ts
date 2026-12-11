import type { APIRoute } from 'astro';
import { API_MAX_PAGE_SIZE, collectAll } from '../lib/collect.ts';
import { config } from '../lib/config.ts';
import { api } from '../lib/page.ts';
import { absoluteUrl, sitemapXml, type SitemapEntry } from '../lib/seo.ts';

const STATIC_PATHS = ['/', '/profil', '/visi-misi', '/berita', '/kegiatan', '/guru', '/prestasi', '/ppdb', '/kontak'];
const XML_CACHE = 'public, max-age=300';

export const GET: APIRoute = async () => {
  try {
    const [posts, albums] = await Promise.all([
      collectAll((page) => api.posts({ page, pageSize: API_MAX_PAGE_SIZE })),
      collectAll((page) => api.albums({ page, pageSize: API_MAX_PAGE_SIZE })),
    ]);
    const entries: SitemapEntry[] = [
      ...STATIC_PATHS.map((path) => ({ loc: absoluteUrl(config.siteUrl, path) })),
      ...posts.map((post) => ({ loc: absoluteUrl(config.siteUrl, `/berita/${post.slug}`), lastmod: post.updatedAt.slice(0, 10) })),
      ...albums.map((album) => ({ loc: absoluteUrl(config.siteUrl, `/kegiatan/${album.slug}`), lastmod: album.eventDate })),
    ];
    return new Response(sitemapXml(entries), {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': XML_CACHE },
    });
  } catch (error) {
    console.warn(`[kelas-web] sitemap gagal dibuat: ${error instanceof Error ? error.message : 'galat'}`);
    return new Response('Peta situs sedang tidak tersedia.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '30' },
    });
  }
};
