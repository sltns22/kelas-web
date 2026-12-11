// Tangkapan layar keadaan interaktif: lightbox terbuka dan menu HP terbuka.
// Pakai: node e2e/shots-interactive.mjs <folder-keluaran> [alamat-dasar]
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { sampleRoutes, viewportFor } from './lib.mjs';

const [outDir, base = 'http://localhost:4321'] = process.argv.slice(2);
if (!outDir) {
  console.error('Pakai: node e2e/shots-interactive.mjs <folder-keluaran> [alamat-dasar]');
  process.exit(1);
}
const album = (await sampleRoutes('http://127.0.0.1:3000', 'sd-negeri-demo')).find((r) => r.startsWith('/kegiatan/'));
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: viewportFor(width) });
    await page.goto(base + album);
    await page.locator('[data-gallery] a[data-photo]').nth(1).click();
    await page.waitForFunction(() => document.querySelector('[data-image]')?.naturalWidth > 0);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: join(outDir, `lightbox-${width}.png`) });
    if (width === 390) {
      await page.goto(`${base}/berita`);
      await page.locator('details[data-menu] > summary').click();
      await page.screenshot({ path: join(outDir, `menu-hp-${width}.png`) });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
