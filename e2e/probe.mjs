// Alat bantu pengembangan: jalankan ekspresi di halaman dan cetak hasilnya.
// Pakai: node e2e/probe.mjs <url> <lebar> "<ekspresi JS>"
import { chromium } from 'playwright-core';
import { loadAllImages, viewportFor } from './lib.mjs';

const [url, width = '1280', expression = 'document.title'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: viewportFor(Number(width)) });
  page.on('console', (msg) => console.log(`[console.${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (err) => console.log(`[pageerror] ${err.message}`));
  await page.goto(url, { waitUntil: 'load' });
  await loadAllImages(page);
  console.log(JSON.stringify(await page.evaluate(expression), null, 1));
} finally {
  await browser.close();
}
