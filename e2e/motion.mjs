// Uji gerakan website: npm run e2e:motion
// Prasyarat: API dan website jalan (dev atau start). Memakai Microsoft Edge lewat playwright-core.
// Yang diperiksa: gerakan hanya aktif bila pengunjung tidak meminta gerakan dikurangi, isi selalu
// bisa terlihat, kepala halaman menyusut menjadi bilah lekat, angka berhitung tepat, pita berjalan bisa dijeda,
// tidak ada pergeseran tata letak, dan tidak ada galir.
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
  const SELECTORS = '.enter, .reveal, .settle, .wave-in, .parallax, .count-up, .marquee-track, .header-logo, .header-chips';
  const moving = await styleOf(page, SELECTORS, ['animationName']);
  check('gerakan dikurangi: tidak ada animasi (hero, gulir, gelombang, parallax, hitung, pita, kepala halaman)', moving.length > 10 && moving.every((s) => s.animationName === 'none'), `${moving.filter((s) => s.animationName !== 'none').length} bergerak dari ${moving.length}`);
  const hidden = await styleOf(page, '.reveal, .enter, .wave-in', ['opacity']);
  check('gerakan dikurangi: semua isi langsung terlihat (opacity 1)', hidden.every((s) => s.opacity === '1'));
  const header = await styleOf(page, '.site-header', ['viewTransitionName', 'position']);
  check('gerakan dikurangi: tanpa transisi pindah halaman, kepala halaman tidak menyusut', header[0]?.viewTransitionName === 'none' && header[0]?.position === 'relative', JSON.stringify(header[0]));
  const counts = await page.evaluate(() => [...document.querySelectorAll('.count-up')].map((el) => ({ to: el.dataset.to, text: el.textContent.trim(), color: getComputedStyle(el.querySelector('.count-value')).color })));
  check('gerakan dikurangi: angka langsung angka akhir dan terlihat', counts.length >= 3 && counts.every((c) => c.text === c.to && c.color !== 'rgba(0, 0, 0, 0)'), JSON.stringify(counts));
  const marquee = await page.evaluate(() => ({
    copy: getComputedStyle(document.querySelector('.marquee-copy')).display,
    toggle: getComputedStyle(document.querySelector('.marquee-toggle')).display,
    overflow: [...document.querySelectorAll('.marquee-group:not(.marquee-copy) > li')].some((li) => li.getBoundingClientRect().right > window.innerWidth),
  }));
  check('gerakan dikurangi: pita berjalan menjadi deretan diam tanpa salinan dan tombol jeda, semua butir terlihat', marquee.copy === 'none' && marquee.toggle === 'none' && !marquee.overflow, JSON.stringify(marquee));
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

  const waves = await styleOf(page, '.wave-in', ['animationName']);
  check('gerakan: empat bulatan ikon masuk seperti gelombang', waves.length === 4 && waves.every((s) => s.animationName === 'rise'), JSON.stringify(waves));

  // Kepala halaman: di atas, kartu utuh; setelah digulir, tinggal baris menu yang lekat di atas layar.
  const headerState = () =>
    page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Menu utama"]').getBoundingClientRect();
      return {
        navTop: Math.round(nav.top),
        logo: getComputedStyle(document.querySelector('.header-logo')).transform,
        chips: Number(getComputedStyle(document.querySelector('.header-chips')).opacity),
      };
    });
  const atTop = await headerState();
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(300);
  const scrolled = await headerState();
  const unmoved = (t) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';
  check('gerakan: kepala halaman utuh di atas (logo di tempat, chip kontak terlihat)', unmoved(atTop.logo) && atTop.chips === 1, JSON.stringify(atTop));
  check(
    'gerakan: setelah digulir menu tetap terlihat di atas layar, logo pindah ke baris menu, chip kontak memudar',
    scrolled.navTop >= 0 && scrolled.navTop < 64 && !unmoved(scrolled.logo) && scrolled.chips === 0,
    JSON.stringify(scrolled),
  );
  const vt = (await styleOf(page, '.site-header', ['viewTransitionName']))[0]?.viewTransitionName;
  check('gerakan: kepala halaman tetap diam saat pindah halaman', vt === 'site-header', vt);

  // Angka berhitung naik: 0 sebelum terlihat, angka akhir setelah utuh di layar. Teks HTML selalu angka akhir.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => [...document.querySelectorAll('.count-up')].map((el) => getComputedStyle(el).getPropertyValue('--num')));
  check('gerakan: angka belum berhitung sebelum pita terlihat', before.length >= 3 && before.every((n) => n === '0'), JSON.stringify(before));
  await page.locator('#angka-judul').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  const after = await page.evaluate(() =>
    [...document.querySelectorAll('.count-up')].map((el) => ({ to: el.dataset.to, num: getComputedStyle(el).getPropertyValue('--num'), text: el.textContent.trim() })),
  );
  check('gerakan: hitung naik berakhir tepat pada angka sebenarnya', after.every((c) => c.num === c.to && c.text === c.to), JSON.stringify(after));

  // Parallax: foto latar pita bergeser saat pita digulir, tanpa mengubah tata letak.
  const parallaxAt = () => page.evaluate(() => getComputedStyle(document.querySelector('.parallax')).transform);
  const p1 = await parallaxAt();
  await page.evaluate(() => window.scrollBy(0, 300));
  await page.waitForTimeout(200);
  const p2 = await parallaxAt();
  check('gerakan: foto latar pita bergeser pelan saat digulir', p1 !== p2 && p1 !== 'none', `${p1} -> ${p2}`);

  // Pita berjalan: bergerak, berhenti saat disorot, bisa dijeda dengan tombol (juga dengan papan ketik).
  const marquee = page.locator('.marquee');
  await marquee.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.mouse.move(2, 2);
  await page.waitForTimeout(200);
  const playState = () => page.evaluate(() => getComputedStyle(document.querySelector('.marquee-track')).animationPlayState);
  const track = await page.evaluate(() => getComputedStyle(document.querySelector('.marquee-track')).animationName);
  check('pita berjalan: bergerak', track === 'marquee' && (await playState()) === 'running', `${track} ${await playState()}`);
  // Pita bergerak, jadi tidak "stabil" bagi hover(); arahkan tetikus ke tengah pita secara langsung.
  const box = await page.locator('.marquee-track').boundingBox();
  await page.mouse.move(640, box.y + box.height / 2);
  check('pita berjalan: berhenti saat disorot', (await playState()) === 'paused');
  await page.mouse.move(2, 2);
  const toggle = page.locator('.marquee-toggle input');
  await toggle.focus();
  check('pita berjalan: berhenti saat tombol jeda difokus', (await playState()) === 'paused');
  await page.keyboard.press('Space');
  await page.locator('body').focus();
  await page.evaluate(() => document.activeElement?.blur());
  check('pita berjalan: tetap berhenti setelah dijeda dengan papan ketik', (await toggle.isChecked()) && (await playState()) === 'paused');
  await page.locator('.marquee-toggle').click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(2, 2);
  check('pita berjalan: berjalan lagi setelah tombol ditekan ulang', !(await toggle.isChecked()) && (await playState()) === 'running');
  const copy = await page.evaluate(() => document.querySelector('.marquee-copy')?.getAttribute('aria-hidden'));
  check('pita berjalan: salinan kedua tersembunyi dari pembaca layar', copy === 'true', copy);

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
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(150);
  const cardTop = await page.evaluate(() => Math.round(document.querySelector('.header-card').getBoundingClientRect().top));
  check('HP: kartu kepala halaman tetap melayang di atas layar saat digulir', cardTop === 8, `top ${cardTop}`);
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.detail && !r.ok ? `  -> ${r.detail}` : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} pemeriksaan lulus`);
process.exit(failed.length === 0 ? 0 : 1);
