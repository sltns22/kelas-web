// Tangkapan layar semua rute pada tiga lebar.
// Pakai: node e2e/shots.mjs <folder-keluaran>
// Env opsional: SHOTS_BASE (bawaan http://localhost:4321), SHOTS_ROUTES (dipisah koma), SHOTS_WIDTHS, SHOTS_REDUCED,
// SHOTS_API (bawaan http://127.0.0.1:3000), SHOTS_SCHOOL (bawaan sd-negeri-demo), SHOTS_PREFIX.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { loadAllImages, sampleRoutes, slugName, STATIC_ROUTES, viewportFor, WIDTHS } from './lib.mjs';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Pakai: node e2e/shots.mjs <folder-keluaran>');
  process.exit(1);
}
const base = process.env.SHOTS_BASE ?? 'http://localhost:4321';
const widths = process.env.SHOTS_WIDTHS ? process.env.SHOTS_WIDTHS.split(',').map(Number) : WIDTHS;
const prefix = process.env.SHOTS_PREFIX ?? '';
const routes = process.env.SHOTS_ROUTES
  ? process.env.SHOTS_ROUTES.split(',')
  : [
      ...STATIC_ROUTES,
      ...(await sampleRoutes(process.env.SHOTS_API ?? 'http://127.0.0.1:3000', process.env.SHOTS_SCHOOL ?? 'sd-negeri-demo')),
      '/halaman-tidak-ada',
    ];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const width of widths) {
    // SHOTS_REDUCED=1: gerakan dikurangi, supaya isi yang muncul saat digulir ikut terlihat di tangkapan satu halaman.
    const context = await browser.newContext({
      viewport: viewportFor(width),
      deviceScaleFactor: 1,
      reducedMotion: process.env.SHOTS_REDUCED ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'load' });
      await loadAllImages(page);
      const file = join(outDir, prefix + slugName(route, width));
      await page.screenshot({ path: file, fullPage: true });
      console.log(file);
      // Potongan tinggi tetap agar detail kecil (jarak, teks) bisa dinilai pada lebar HP.
      const segment = Number(process.env.SHOTS_SEGMENT ?? 0);
      if (segment > 0) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0, n = 1; y < height; y += segment, n++) {
          const part = file.replace(/\.png$/, `-p${n}.png`);
          await page.screenshot({ path: part, fullPage: true, clip: { x: 0, y, width, height: Math.min(segment, height - y) } });
        }
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
