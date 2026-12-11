// Uji peramban otomatis terhadap hasil build (npm run build lebih dulu).
// Memakai Microsoft Edge lewat playwright-core dan API KELAS yang sedang jalan (hanya membaca).
// Env opsional: E2E_API (bawaan http://127.0.0.1:3000), E2E_DRAFT_MEDIA_ID, E2E_DB_CONTAINER (bawaan kelas-dev-db-1).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { loadAllImages, ROOT, sampleRoutes, startServer, STATIC_ROUTES, viewportFor, WIDTHS } from './lib.mjs';
import { closedNoHero, startMockApi } from './mock-api.mjs';

const API = process.env.E2E_API ?? 'http://127.0.0.1:3000';
const SCHOOL = 'sd-negeri-demo';
const DRAFT_POST = { title: 'Rencana Kegiatan Pentas Seni Akhir Semester', slug: 'rencana-kegiatan-pentas-seni-akhir-semester' };
const DRAFT_ALBUM = { title: 'Latihan Pentas Seni', slug: 'latihan-pentas-seni' };
const BUDGET_HTML_CSS_GZ = 100 * 1024;
const BUDGET_JS = 5 * 1024;
const AXE_ROUTES_WIDTHS = [1280, 390];

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

let steps = 0;
const failures = [];
function check(condition, message) {
  steps++;
  if (!condition) {
    failures.push(message);
    console.log(`  GAGAL: ${message}`);
  }
}

if (!existsSync(join(ROOT, 'dist/server/entry.mjs'))) {
  console.error('dist/ belum ada. Jalankan "npm run build" lebih dulu.');
  process.exit(1);
}
await fetch(`${API}/api/ready`).catch(() => {
  console.error(`API KELAS tidak menjawab di ${API}. Nyalakan backend lebih dulu.`);
  process.exit(1);
});

function draftMediaId() {
  if (process.env.E2E_DRAFT_MEDIA_ID) return process.env.E2E_DRAFT_MEDIA_ID;
  // Hanya SELECT: mengambil satu gambar milik album draf untuk memastikan gambar draf tidak bocor.
  const container = process.env.E2E_DB_CONTAINER ?? 'kelas-dev-db-1';
  const sql = `SELECT ap.media_id FROM album_photos ap JOIN albums a ON a.id = ap.album_id WHERE a.slug = '${DRAFT_ALBUM.slug}' AND a.status = 'draft' LIMIT 1`;
  try {
    return execFileSync('docker', ['exec', container, 'psql', '-U', 'kelas', '-d', 'kelas_dev', '-At', '-c', sql], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

// Instans uji: utama (3 butir per halaman agar ada halaman 2), API mati, sekolah kosong, sekolah tidak dikenal.
const main = await startServer({ port: 4610, env: { LIST_PAGE_SIZE: '3', SITE_URL: 'http://127.0.0.1:4610' } });
const down = await startServer({ port: 4611, env: { API_URL: 'http://127.0.0.1:9' } });
const empty = await startServer({ port: 4612, env: { SCHOOL_SLUG: 'sd-lain' } });
const unknown = await startServer({ port: 4613, env: { SCHOOL_SLUG: 'sekolah-tidak-ada' } });
// PPDB ditutup dan tanpa foto hero, lewat API tiruan yang mengubah jawaban API asli (backend tidak diubah).
const closedApi = await startMockApi({ port: 4698, upstream: API, transform: closedNoHero });
const closed = await startServer({ port: 4614, env: { API_URL: closedApi.url } });
// Nama dan judul sangat panjang (API tiruan): tata letak tidak boleh melebar.
const longApi = await startMockApi({ port: 4697, upstream: API });
const long = await startServer({ port: 4615, env: { API_URL: longApi.url } });
const servers = [main, down, empty, unknown, closed, long];

const routes = [...STATIC_ROUTES, '/berita?page=2', ...(await sampleRoutes(API, SCHOOL))];
const albumRoute = routes.find((r) => r.startsWith('/kegiatan/'));
const browser = await chromium.launch({ channel: 'msedge' });

async function openPage(context, url) {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  const response = await page.goto(url, { waitUntil: 'load' });
  return { page, errors, response };
}

async function pageFacts(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
    h1: document.querySelectorAll('h1').length,
    lang: document.documentElement.lang,
    brokenImages: [...document.images]
      .filter((img) => img.getAttribute('src') && !(img.complete && img.naturalWidth > 0))
      .map((img) => img.getAttribute('src')),
    imagesWithoutAlt: [...document.images].filter((img) => !img.hasAttribute('alt')).length,
    internalLinks: [...document.querySelectorAll('a[href]')]
      .map((a) => new URL(a.getAttribute('href'), location.href))
      .filter((u) => u.origin === location.origin)
      .map((u) => u.pathname + u.search),
  }));
}

const internalLinks = new Set();
try {
  // 1. Semua rute pada tiga lebar.
  for (const width of WIDTHS) {
    console.log(`Lebar ${width}px`);
    const context = await browser.newContext({ viewport: viewportFor(width) });
    for (const route of routes) {
      const { page, errors, response } = await openPage(context, main.url + route);
      await loadAllImages(page);
      const facts = await pageFacts(page);
      const where = `${route} @${width}`;
      check(response?.status() === 200, `${where}: status ${response?.status()}`);
      check(errors.length === 0, `${where}: galat konsol ${errors.join(' | ')}`);
      check(facts.scrollWidth <= facts.innerWidth, `${where}: galir horizontal ${facts.scrollWidth} > ${facts.innerWidth}`);
      check(facts.brokenImages.length === 0, `${where}: gambar gagal ${facts.brokenImages.join(', ')}`);
      check(facts.imagesWithoutAlt === 0, `${where}: ${facts.imagesWithoutAlt} gambar tanpa atribut alt`);
      check(facts.title.length > 0, `${where}: <title> kosong`);
      check(facts.description.length > 0, `${where}: meta description kosong`);
      check(facts.canonical.startsWith(main.url), `${where}: canonical "${facts.canonical}"`);
      check(facts.h1 === 1, `${where}: h1 berjumlah ${facts.h1}`);
      check(facts.lang === 'id', `${where}: lang="${facts.lang}"`);
      for (const link of facts.internalLinks) internalLinks.add(link);

      if (AXE_ROUTES_WIDTHS.includes(width)) {
        await page.evaluate(AXE_SOURCE);
        const result = await page.evaluate(() =>
          window.axe.run(document, { resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }),
        );
        const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        check(
          serious.length === 0,
          `${where}: axe ${serious.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(' ')}`).join('; ')}`,
        );
      }
      await page.close();
    }
    await context.close();
  }

  // 2. Semua tautan internal yang muncul di halaman menjawab 200.
  console.log(`Tautan internal: ${internalLinks.size}`);
  for (const link of internalLinks) {
    const response = await fetch(main.url + link, { redirect: 'manual' });
    check(response.status === 200, `tautan ${link}: status ${response.status}`);
    await response.body?.cancel();
  }

  // 3. Lightbox: buka, panah, Esc, fokus kembali.
  for (const width of [1280, 390]) {
    console.log(`Lightbox @${width}`);
    const context = await browser.newContext({ viewport: viewportFor(width), hasTouch: width < 600 });
    const { page, errors } = await openPage(context, main.url + albumRoute);
    const links = page.locator('[data-gallery] a[data-photo]');
    const count = await links.count();
    check(count >= 2, `lightbox: foto di galeri ${count}`);
    await links.nth(0).click();
    const dialog = page.locator('dialog[data-lightbox]');
    check(await dialog.evaluate((d) => d.open), 'lightbox: dialog tidak terbuka');
    check((await page.locator('[data-counter]').textContent()) === `Foto 1 dari ${count}`, 'lightbox: penghitung awal');
    const firstSrc = await page.locator('[data-image]').getAttribute('src');
    check(new URL(firstSrc ?? '', main.url).pathname === (await links.nth(0).getAttribute('href')), `lightbox: gambar pertama (${firstSrc})`);
    await page.keyboard.press('ArrowRight');
    check((await page.locator('[data-counter]').textContent()) === `Foto 2 dari ${count}`, 'lightbox: panah kanan');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    check((await page.locator('[data-counter]').textContent()) === `Foto ${count} dari ${count}`, 'lightbox: panah kiri memutar');
    await page.locator('[data-next]').click();
    check((await page.locator('[data-counter]').textContent()) === `Foto 1 dari ${count}`, 'lightbox: tombol berikutnya');
    const focusInside = await page.evaluate(() => document.querySelector('dialog[data-lightbox]')?.contains(document.activeElement));
    check(focusInside, 'lightbox: fokus tidak di dalam dialog');
    await page.waitForFunction(() => document.querySelector('[data-image]')?.naturalWidth > 0);
    await page.keyboard.press('Escape');
    check(!(await dialog.evaluate((d) => d.open)), 'lightbox: Esc tidak menutup');
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('href'));
    check(focused === (await links.nth(0).getAttribute('href')), `lightbox: fokus kembali ke foto (${focused})`);
    check(errors.length === 0, `lightbox: galat konsol ${errors.join(' | ')}`);
    await context.close();
  }

  // 4. Menu HP: buka, Esc menutup dan fokus kembali, tautan berpindah halaman.
  {
    console.log('Menu HP');
    const context = await browser.newContext({ viewport: viewportFor(390) });
    const { page } = await openPage(context, `${main.url}/`);
    const summary = page.locator('details[data-menu] > summary');
    check(await summary.isVisible(), 'menu HP: tombol tidak terlihat');
    check(!(await page.locator('nav[aria-label="Menu utama"] >> nth=0').isVisible()), 'menu HP: menu desktop terlihat di HP');
    await summary.click();
    const menuLink = page.locator('details[data-menu] a[href="/berita"]');
    check(await menuLink.isVisible(), 'menu HP: tautan tidak muncul setelah dibuka');
    await page.keyboard.press('Escape');
    check(!(await page.locator('details[data-menu]').evaluate((d) => d.open)), 'menu HP: Esc tidak menutup');
    check(await summary.evaluate((s) => s === document.activeElement), 'menu HP: fokus tidak kembali ke tombol');
    await page.keyboard.press('Enter');
    check(await menuLink.isVisible(), 'menu HP: tidak bisa dibuka dengan papan ketik');
    await menuLink.click();
    await page.waitForURL(`${main.url}/berita`);
    check(new URL(page.url()).pathname === '/berita', 'menu HP: tautan tidak berpindah halaman');
    await context.close();
  }

  // 4b. Beranda: kartu kepala halaman, pita angka, kartu PPDB, sambutan, pita berjalan, dan keadaan lain.
  {
    console.log('Komponen beranda');
    const apiHome = await (await fetch(`${API}/api/public/schools/${SCHOOL}/home`)).json();
    const apiStaff = await (await fetch(`${API}/api/public/schools/${SCHOOL}/staff`)).json();
    const context = await browser.newContext({ viewport: viewportFor(1280) });
    const { page } = await openPage(context, `${main.url}/`);

    const chips = await page.locator('.header-chips a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    check(chips.length === 3, `kepala halaman: chip kontak ${chips.length}, harus 3 (telepon, WhatsApp, alamat)`);
    check(chips[0]?.startsWith('tel:') && chips[1]?.startsWith('https://wa.me/') && chips[2]?.startsWith('https://maps'), `kepala halaman: urutan chip ${chips.join(', ')}`);
    const quick = await page.locator('nav[aria-label="Tautan cepat"] a').evaluateAll((links) => links.map((a) => a.textContent.trim()));
    check(quick.join('|') === 'Berita|Pengumuman|PPDB|Masuk aplikasi', `bilah info: tautan cepat ${quick.join('|')}`);
    check(await page.locator('.header-chips').isVisible(), 'kepala halaman: chip kontak tidak terlihat di layar lebar');

    const currentYear = Number(new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date()));
    const s = apiHome.stats;
    const years = apiHome.settings.foundedYear ? currentYear - apiHome.settings.foundedYear : 0;
    const expected = [years, s.students, s.staff, s.achievements, s.albums].filter((n) => n > 0).map(String);
    const shown = await page.locator('.count-up').evaluateAll((els) => els.map((el) => [el.dataset.to, el.textContent.trim()]));
    check(JSON.stringify(shown.map(([to]) => to)) === JSON.stringify(expected), `pita angka: ${JSON.stringify(shown)}, harus ${expected.join(',')}`);
    check(shown.every(([to, text]) => to === text), 'pita angka: teks HTML bukan angka akhir');
    check((await page.locator('#angka-judul').textContent())?.includes('Sekolah kami dalam angka') ?? false, 'pita angka: judul');

    const ppdbTitles = await page.locator('#ppdb article h3').allTextContents();
    check(ppdbTitles.length === 2 && ppdbTitles[0] === 'Syarat' && ppdbTitles[1] === 'Cara mendaftar', `kartu PPDB: ${ppdbTitles.join(', ')}`);
    check(await page.locator('#ppdb a[href^="https://wa.me/"]').count() >= 1, 'kartu PPDB: tanpa tombol WhatsApp');

    const principal = apiStaff.find((p) => /kepala\s+sekolah/i.test(p.position));
    check(principal && (await page.locator('#sambutan figcaption').textContent())?.includes(principal.name), 'sambutan: nama kepala sekolah');
    const marqueeItems = await page.locator('.marquee-group:not(.marquee-copy) > li').count();
    check(marqueeItems === apiHome.albums.length + apiHome.achievements.length, `pita berjalan: ${marqueeItems} butir`);
    check((await page.locator('.marquee-copy').getAttribute('aria-hidden')) === 'true', 'pita berjalan: salinan tidak aria-hidden');
    check((await page.locator('.marquee-toggle input[type="checkbox"]').getAttribute('aria-label')) === 'Jeda pita berjalan', 'pita berjalan: tombol jeda');
    check((await page.locator('#keluarga article').count()) === 3, 'keluarga sekolah: harus 3 kartu (guru, prestasi, visi)');
    const features = await page.locator('section[aria-labelledby="jelajah-judul"] h3').allTextContents();
    check(features.length === 4 && features[3]?.trim() === 'Pendaftaran', `bulatan ikon: ${features.join(', ')}`);
    await context.close();

    // PPDB ditutup dan tanpa foto hero (API tiruan), pada dua lebar, dengan axe.
    for (const width of [1280, 390]) {
      const ctx = await browser.newContext({ viewport: viewportFor(width) });
      const { page: closedPage, errors, response } = await openPage(ctx, `${closed.url}/`);
      const where = `PPDB ditutup @${width}`;
      check(response?.status() === 200, `${where}: status ${response?.status()}`);
      check(errors.length === 0, `${where}: galat konsol ${errors.join(' | ')}`);
      const body = await closedPage.locator('#ppdb').textContent();
      check(body?.includes('Belum dibuka') && body.includes('Pendaftaran belum dibuka'), `${where}: keadaan belum dibuka`);
      check((await closedPage.locator('#ppdb article').count()) === 1, `${where}: harus satu kartu disorot`);
      const last = await closedPage.locator('section[aria-labelledby="jelajah-judul"] h3').last().textContent();
      check(last?.trim() === 'Masuk aplikasi', `${where}: bulatan keempat ${last}`);
      check((await closedPage.locator('#hero-judul').count()) === 1 && (await closedPage.locator('section[aria-labelledby="hero-judul"] img').count()) === 0, `${where}: hero masih memuat foto`);
      check((await closedPage.locator('section[aria-labelledby="hero-judul"] a[href="/ppdb"]').count()) === 0, `${where}: hero masih mengajak mendaftar`);
      const facts = await pageFacts(closedPage);
      check(facts.scrollWidth <= facts.innerWidth, `${where}: galir horizontal`);
      await closedPage.evaluate(AXE_SOURCE);
      const result = await closedPage.evaluate(() =>
        window.axe.run(document, { resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }),
      );
      const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      check(serious.length === 0, `${where}: axe ${serious.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`).join('; ')}`);
      await ctx.close();
    }

    // Teks sangat panjang pada lebar HP dan layar lebar: tanpa galir horizontal.
    for (const width of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: viewportFor(width) });
      for (const path of ['/', '/berita', '/kegiatan', '/guru', '/prestasi', '/kontak', albumRoute]) {
        const { page: longPage, errors } = await openPage(ctx, long.url + path);
        const facts = await pageFacts(longPage);
        check(errors.length === 0, `teks panjang ${path} @${width}: galat konsol ${errors.join(' | ')}`);
        check(facts.scrollWidth <= facts.innerWidth, `teks panjang ${path} @${width}: galir ${facts.scrollWidth} > ${facts.innerWidth}`);
        await longPage.close();
      }
      await ctx.close();
    }
  }

  // 5. 404 untuk slug tidak ada, parameter salah, dan gambar draf.
  console.log('404 dan konten draf');
  const draftMedia = draftMediaId();
  check(/^[0-9a-f-]{36}$/.test(draftMedia), 'id gambar draf tidak ditemukan (set E2E_DRAFT_MEDIA_ID)');
  const notFoundPaths = [
    '/berita/berita-yang-tidak-ada',
    '/kegiatan/album-yang-tidak-ada',
    `/berita/${DRAFT_POST.slug}`,
    `/kegiatan/${DRAFT_ALBUM.slug}`,
    '/berita?kind=lainnya',
    '/berita?page=0',
    '/berita?page=abc',
    '/berita?page=999',
    '/kegiatan?page=999',
    '/media/bukan-uuid',
    '/media/00000000-0000-4000-8000-000000000000',
    `/media/${draftMedia}`,
    '/halaman-tidak-ada',
  ];
  for (const path of notFoundPaths) {
    const response = await fetch(main.url + path);
    const body = await response.text();
    check(response.status === 404, `${path}: status ${response.status}, harus 404`);
    if (!path.startsWith('/media/')) check(body.includes('Halaman tidak ditemukan'), `${path}: bukan halaman 404 ramah`);
  }

  // 6. Konten draf tidak muncul di halaman, sitemap, dan feed.
  const surfaces = ['/', '/berita', '/berita?kind=pengumuman', '/berita?page=2', '/kegiatan', '/kegiatan?page=2', '/sitemap.xml', '/feed.xml'];
  for (const path of surfaces) {
    const response = await fetch(main.url + path);
    if (response.status === 404) continue;
    const body = await response.text();
    check(!body.includes(DRAFT_POST.title) && !body.includes(DRAFT_POST.slug), `${path}: memuat berita draf`);
    check(!body.includes(DRAFT_ALBUM.title) && !body.includes(DRAFT_ALBUM.slug), `${path}: memuat album draf`);
    if (draftMedia) check(!body.includes(draftMedia), `${path}: memuat gambar draf`);
  }
  const sitemap = await (await fetch(`${main.url}/sitemap.xml`)).text();
  check(sitemap.includes('<urlset') && sitemap.includes(`${main.url}/berita/`), 'sitemap: tidak memuat berita');
  const feed = await fetch(`${main.url}/feed.xml`);
  check(feed.headers.get('content-type')?.startsWith('application/rss+xml') ?? false, 'feed: content-type');
  check((await feed.text()).includes('<item>'), 'feed: tidak ada butir');
  const robots = await (await fetch(`${main.url}/robots.txt`)).text();
  check(robots.includes(`Sitemap: ${main.url}/sitemap.xml`), 'robots.txt: tanpa Sitemap');

  // 7. Header keamanan, cache, dan kompresi.
  const home = await fetch(`${main.url}/`, { headers: { 'accept-encoding': 'gzip' } });
  const csp = home.headers.get('content-security-policy') ?? '';
  check(/script-src 'self'(;|$)/.test(csp) && !csp.includes('unsafe-inline'), `CSP: ${csp}`);
  check(csp.includes("frame-ancestors 'none'"), 'CSP: tanpa frame-ancestors');
  check(home.headers.get('x-content-type-options') === 'nosniff', 'header nosniff');
  check(home.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'header Referrer-Policy');
  check(Boolean(home.headers.get('permissions-policy')), 'header Permissions-Policy');
  check(home.headers.get('cache-control') === 'public, max-age=60, stale-while-revalidate=300', 'Cache-Control halaman');
  const media = await fetch(`${main.url}/media/${(await (await fetch(`${API}/api/public/schools/${SCHOOL}`)).json()).settings.heroMedia.id}`);
  check(media.status === 200 && media.headers.get('content-type')?.startsWith('image/'), 'media: gambar terbit tidak bisa dibuka');
  check(media.headers.get('cache-control')?.startsWith('public') ?? false, 'media: Cache-Control publik');
  await media.body?.cancel();

  // 8. API mati: 503 ramah tanpa rincian galat. Sekolah kosong: keadaan kosong. Sekolah tidak dikenal: 404.
  console.log('API mati, sekolah kosong, sekolah tidak dikenal');
  for (const path of ['/', '/berita', '/kegiatan/apa-saja']) {
    const started = Date.now();
    const response = await fetch(down.url + path);
    const body = await response.text();
    check(response.status === 503, `API mati ${path}: status ${response.status}`);
    check(body.includes('Website sedang disiapkan, coba beberapa saat lagi'), `API mati ${path}: bukan pesan ramah`);
    check(!/ECONNREFUSED|fetch failed|ApiUnavailableError|at \w+ \(/.test(body), `API mati ${path}: rincian galat bocor`);
    check(response.headers.get('retry-after') === '30', `API mati ${path}: tanpa Retry-After`);
    check(Date.now() - started < 6000, `API mati ${path}: terlalu lama`);
  }
  const unknownHome = await fetch(`${unknown.url}/`);
  check(unknownHome.status === 404, `sekolah tidak dikenal: status ${unknownHome.status}`);
  await unknownHome.body?.cancel();
  {
    const context = await browser.newContext({ viewport: viewportFor(390) });
    for (const path of ['/', '/berita', '/kegiatan', '/guru', '/prestasi', '/ppdb', '/kontak', '/profil', '/visi-misi']) {
      const { page, errors, response } = await openPage(context, empty.url + path);
      const facts = await pageFacts(page);
      check(response?.status() === 200, `sekolah kosong ${path}: status ${response?.status()}`);
      check(errors.length === 0, `sekolah kosong ${path}: galat konsol ${errors.join(' | ')}`);
      check(facts.scrollWidth <= facts.innerWidth, `sekolah kosong ${path}: galir horizontal`);
      check(facts.h1 === 1, `sekolah kosong ${path}: h1 ${facts.h1}`);
      await page.close();
    }
    const emptyHome = await (await fetch(`${empty.url}/`)).text();
    check(emptyHome.includes('Belum ada berita.'), 'sekolah kosong: tanpa keadaan kosong berita');
    check(!emptyHome.includes('href="tel:') && !emptyHome.includes('wa.me/62'), 'sekolah kosong: tautan kontak kosong tetap tampil');
    // Sekolah kosong punya 1 murid aktif saja: kurang dari 3 angka, jadi pita angka tidak tampil.
    check(!emptyHome.includes('angka-judul') && !emptyHome.includes('count-up'), 'sekolah kosong: pita angka tampil padahal angka kurang dari 3');
    check(!emptyHome.includes('class="marquee') && !emptyHome.includes('id="sambutan"'), 'sekolah kosong: pita berjalan atau sambutan tampil tanpa data');
    check(!emptyHome.includes('href="https://maps') && !emptyHome.includes('Alamat</span>'), 'sekolah kosong: chip alamat kosong tetap tampil');
    check(emptyHome.includes('Belum dibuka'), 'sekolah kosong: PPDB harus "Belum dibuka"');
    await context.close();
  }

  // 9. Anggaran ukuran per halaman (gzip) dan JS sendiri.
  console.log('Ukuran halaman (gzip)');
  const assetCache = new Map();
  const sizeOf = async (path) => {
    if (!assetCache.has(path)) assetCache.set(path, Buffer.from(await (await fetch(main.url + path)).arrayBuffer()));
    return assetCache.get(path);
  };
  const rows = [];
  for (const route of routes) {
    const html = Buffer.from(await (await fetch(main.url + route)).arrayBuffer());
    const text = html.toString('utf8');
    const css = [...text.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
    const js = [...text.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    const cssBytes = await Promise.all(css.map(sizeOf));
    const jsBytes = await Promise.all(js.map(sizeOf));
    const htmlGz = gzipSync(html).length;
    const cssGz = cssBytes.reduce((sum, b) => sum + gzipSync(b).length, 0);
    const jsRaw = jsBytes.reduce((sum, b) => sum + b.length, 0);
    const jsGz = jsBytes.reduce((sum, b) => sum + gzipSync(b).length, 0);
    rows.push({ route, htmlGz, cssGz, jsRaw, jsGz });
    check(htmlGz + cssGz < BUDGET_HTML_CSS_GZ, `${route}: HTML+CSS ${htmlGz + cssGz} B gzip melebihi anggaran`);
    check(jsRaw < BUDGET_JS, `${route}: JS ${jsRaw} B melebihi anggaran`);
  }
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.table(rows.map((r) => ({ rute: r.route, 'HTML gz': kb(r.htmlGz), 'CSS gz': kb(r.cssGz), 'JS mentah': kb(r.jsRaw), 'JS gz': kb(r.jsGz) })));
} finally {
  await browser.close();
  for (const server of servers) server.stop();
  closedApi.stop();
  longApi.stop();
}

console.log(`\n${steps} langkah, ${failures.length} gagal.`);
if (failures.length > 0) {
  for (const failure of failures) console.log(` - ${failure}`);
  process.exit(1);
}
