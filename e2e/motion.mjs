// Uji gerakan website: npm run e2e:motion
// Prasyarat: API dan website jalan (dev atau start). Memakai Microsoft Edge lewat playwright-core.
// Yang diperiksa: gerakan hanya aktif bila pengunjung tidak meminta gerakan dikurangi, isi selalu
// bisa terlihat, kepala halaman berbayang saat digulir, tidak ada pergeseran tata letak, dan tidak ada galir.
import { chromium } from 'playwright-core';

const BASE = process.env.E2E_BASE ?? 'http://localhost:4321';
const ROUTES = ['/', '/berita', '/kegiatan', '/kegiatan/belajar-di-kebun-sekolah', '/profil', '/guru', '/prestasi', '/ppdb'];
const MAX_CLS = 0.02;
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function open(options, path) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
  return { context, page };
}

const styleOf = (page, selector, props) =>
  page.evaluate(
    ([sel, keys]) => [...document.querySelectorAll(sel)].map((el) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(el)[k]]))),
    [selector, props],
  );

async function scrollThrough(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 350) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
}

// ---------- A. Pengunjung meminta gerakan dikurangi ----------
{
  const { context, page } = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, '/');
  const moving = await styleOf(page, '.enter, .reveal, .settle', ['animationName']);
  check('gerakan dikurangi: tidak ada animasi pada .enter/.reveal/.settle', moving.length > 0 && moving.every((s) => s.animationName === 'none'), `${moving.length} elemen`);
  const hidden = await styleOf(page, '.reveal, .enter', ['opacity']);
  check('gerakan dikurangi: semua isi langsung terlihat (opacity 1)', hidden.every((s) => s.opacity === '1'));
  const header = await styleOf(page, '.site-header', ['viewTransitionName', 'animationName']);
  check('gerakan dikurangi: tanpa transisi pindah halaman dan bayangan gulir', header[0]?.viewTransitionName === 'none' && header[0]?.animationName === 'none', JSON.stringify(header[0]));
  await context.close();
}

// ---------- B. Gerakan aktif ----------
{
  const { context, page } = await open({ viewport: { width: 1280, height: 800 } }, '/');
  const entering = await styleOf(page, '.enter', ['animationName']);
  check('gerakan: hero masuk bertahap', entering.length >= 4 && entering.every((s) => s.animationName === 'rise'), `${entering.length} elemen`);
  await page.waitForTimeout(1300);
  const done = await styleOf(page, '.enter', ['opacity']);
  check('gerakan: hero selesai tampil penuh', done.every((s) => s.opacity === '1'));

  const below = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.reveal')].filter((el) => el.getBoundingClientRect().top > window.innerHeight + 200);
    return cards.length ? Math.min(...cards.map((el) => Number(getComputedStyle(el).opacity))) : null;
  });
  check('gerakan: isi di bawah layar belum tampil sebelum digulir', below !== null && below < 1, `opacity terkecil ${below}`);

  const shadowTop = (await styleOf(page, '.site-header', ['boxShadow']))[0]?.boxShadow;
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(300);
  const shadowScrolled = (await styleOf(page, '.site-header', ['boxShadow']))[0]?.boxShadow;
  const flat = (shadow) => shadow === 'none' || shadow?.endsWith('0px 0px 0px 0px');
  check('gerakan: kepala halaman berbayang setelah digulir', flat(shadowTop) && !flat(shadowScrolled), `${shadowTop} -> ${shadowScrolled}`);
  const vt = (await styleOf(page, '.site-header', ['viewTransitionName']))[0]?.viewTransitionName;
  check('gerakan: kepala halaman tetap diam saat pindah halaman', vt === 'site-header', vt);

  await scrollThrough(page);
  const remaining = await styleOf(page, '.reveal', ['opacity']);
  check('gerakan: setelah digulir sampai bawah semua isi terlihat penuh', remaining.length > 0 && remaining.every((s) => s.opacity === '1'), `${remaining.filter((s) => s.opacity !== '1').length} belum penuh dari ${remaining.length}`);
  await context.close();
}

// ---------- C. Pergeseran tata letak dan galir di semua rute ----------
for (const [label, viewport] of [['1280', { width: 1280, height: 800 }], ['390', { width: 390, height: 844 }]]) {
  for (const route of ROUTES) {
    const { context, page } = await open({ viewport }, route);
    await scrollThrough(page);
    const { cls, overflow } = await page.evaluate(() => ({
      cls: window.__cls,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    check(`${route} @${label}: pergeseran tata letak ${cls.toFixed(4)} (maks ${MAX_CLS})`, cls <= MAX_CLS);
    check(`${route} @${label}: tanpa galir horizontal`, overflow <= 0, `selisih ${overflow}px`);
    await context.close();
  }
}

// ---------- D. Menu HP ----------
{
  const { context, page } = await open({ viewport: { width: 390, height: 844 } }, '/');
  await page.locator('details[data-menu] > summary').click();
  await page.waitForTimeout(100);
  const panel = await page.evaluate(() => getComputedStyle(document.querySelector('details[data-menu][open] > div')).animationName);
  check('menu HP: panel turun halus saat dibuka', panel === 'drop', panel);
  await page.waitForTimeout(300);
  const opacity = await page.evaluate(() => getComputedStyle(document.querySelector('details[data-menu][open] > div')).opacity);
  check('menu HP: panel terlihat penuh setelah gerakan', opacity === '1', opacity);
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.detail && !r.ok ? `  -> ${r.detail}` : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} pemeriksaan lulus`);
process.exit(failed.length === 0 ? 0 : 1);
