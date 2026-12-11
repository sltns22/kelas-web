import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { PostDetail, School, Settings } from './schemas.ts';
import { absoluteUrl, mediaPath, newsArticleJsonLd, rssXml, schoolJsonLd, sitemapXml } from './seo.ts';

const school: School = { name: 'SD Negeri Demo', level: 'SD', slug: 'sd-negeri-demo' };
const settings: Settings = {
  tagline: 'Sekolah ramah anak',
  heroTitle: '',
  heroSubtitle: '',
  heroMedia: { id: '291cc2d6-9162-41c5-bb1a-d64030e878b1', alt: '', width: 960, height: 600 },
  address: 'Jl. Desa 1',
  phone: '0812',
  whatsapp: '',
  email: '',
  mapsUrl: '',
  facebookUrl: 'javascript:alert(1)',
  instagramUrl: 'https://instagram.com/sdn',
  youtubeUrl: '',
  ppdbOpen: true,
};
const SITE = 'https://sdn-demo.sch.id';

describe('alamat', () => {
  test('alamat absolut dan gambar satu asal', () => {
    assert.equal(absoluteUrl(SITE, '/berita/a'), 'https://sdn-demo.sch.id/berita/a');
    assert.equal(mediaPath({ id: 'abc' }), '/media/abc');
  });
});

describe('JSON-LD', () => {
  test('sekolah: hanya tautan sosial yang aman', () => {
    const data = schoolJsonLd(school, settings, SITE);
    assert.deepEqual(data['@type'], ['School', 'EducationalOrganization']);
    assert.equal(data['name'], 'SD Negeri Demo');
    assert.deepEqual(data['sameAs'], ['https://instagram.com/sdn']);
    assert.equal(data['image'], 'https://sdn-demo.sch.id/media/291cc2d6-9162-41c5-bb1a-d64030e878b1');
    assert.equal(data['email'], undefined);
  });

  test('berita: NewsArticle dengan tanggal dan gambar', () => {
    const post: PostDetail = {
      id: '4d66e045-db04-47b1-9acc-34f17c09b3ea',
      slug: 'panen',
      kind: 'berita',
      title: 'Panen',
      excerpt: 'Ringkas',
      publishedAt: '2026-12-05T02:00:00.000Z',
      updatedAt: '2026-12-06T02:00:00.000Z',
      cover: null,
      body: '',
    };
    const data = newsArticleJsonLd(post, school, SITE);
    assert.equal(data['@type'], 'NewsArticle');
    assert.equal(data['url'], 'https://sdn-demo.sch.id/berita/panen');
    assert.equal(data['datePublished'], '2026-12-05T02:00:00.000Z');
    assert.equal(data['image'], undefined);
  });
});

describe('sitemap dan RSS', () => {
  test('sitemap ter-escape', () => {
    const xml = sitemapXml([{ loc: `${SITE}/berita?kind=a&b=1`, lastmod: '2026-12-05' }, { loc: `${SITE}/` }]);
    assert.match(xml, /<loc>https:\/\/sdn-demo\.sch\.id\/berita\?kind=a&amp;b=1<\/loc><lastmod>2026-12-05<\/lastmod>/);
    assert.match(xml, /<url><loc>https:\/\/sdn-demo\.sch\.id\/<\/loc><\/url>/);
  });

  test('RSS memuat butir dengan tanggal RFC 822', () => {
    const xml = rssXml({
      title: 'Berita <SD>',
      description: 'd',
      link: `${SITE}/`,
      selfLink: `${SITE}/feed.xml`,
      items: [{ title: 'A & B', link: `${SITE}/berita/a`, description: 'x', publishedAt: '2026-12-05T02:00:00.000Z', category: 'Berita' }],
    });
    assert.match(xml, /<title>Berita &lt;SD&gt;<\/title>/);
    assert.match(xml, /<title>A &amp; B<\/title>/);
    assert.match(xml, /<pubDate>Sat, 05 Dec 2026 02:00:00 GMT<\/pubDate>/);
  });
});
