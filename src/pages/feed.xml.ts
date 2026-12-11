import type { APIRoute } from 'astro';
import { API_MAX_PAGE_SIZE } from '../lib/collect.ts';
import { config } from '../lib/config.ts';
import { api } from '../lib/page.ts';
import { absoluteUrl, rssXml } from '../lib/seo.ts';
import { POST_KIND_LABEL } from '../lib/site.ts';

const FEED_CACHE = 'public, max-age=300';

/** RSS 30 kabar terbaru (berita dan pengumuman). */
export const GET: APIRoute = async () => {
  try {
    const [site, posts] = await Promise.all([api.site(), api.posts({ page: 1, pageSize: API_MAX_PAGE_SIZE })]);
    const xml = rssXml({
      title: `Berita ${site.school.name}`,
      description: site.settings.tagline || `Berita dan pengumuman ${site.school.name}`,
      link: absoluteUrl(config.siteUrl, '/'),
      selfLink: absoluteUrl(config.siteUrl, '/feed.xml'),
      items: posts.items.map((post) => ({
        title: post.title,
        link: absoluteUrl(config.siteUrl, `/berita/${post.slug}`),
        description: post.excerpt,
        publishedAt: post.publishedAt,
        category: POST_KIND_LABEL[post.kind],
      })),
    });
    return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': FEED_CACHE } });
  } catch (error) {
    console.warn(`[kelas-web] feed gagal dibuat: ${error instanceof Error ? error.message : 'galat'}`);
    return new Response('Feed sedang tidak tersedia.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '30' },
    });
  }
};
