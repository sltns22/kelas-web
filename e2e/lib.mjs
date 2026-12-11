// Bantuan bersama untuk uji peramban dan tangkapan layar.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const WIDTHS = [1570, 1280, 390];
const HEIGHT_FOR = { 1570: 900, 1280: 800, 390: 844 };
export const viewportFor = (width) => ({ width, height: HEIGHT_FOR[width] ?? 800 });

/** Rute statis yang wajib ada. */
export const STATIC_ROUTES = [
  '/',
  '/profil',
  '/visi-misi',
  '/berita',
  '/berita?kind=berita',
  '/berita?kind=pengumuman',
  '/kegiatan',
  '/guru',
  '/prestasi',
  '/ppdb',
  '/kontak',
];

/** Slug contoh diambil dari API agar uji tidak bergantung pada data tertentu. */
export async function sampleRoutes(apiUrl, schoolSlug) {
  const base = `${apiUrl}/api/public/schools/${schoolSlug}`;
  const [posts, albums] = await Promise.all([
    fetch(`${base}/posts?pageSize=1`).then((r) => r.json()),
    fetch(`${base}/albums?pageSize=1`).then((r) => r.json()),
  ]);
  const routes = [];
  if (posts.items?.[0]) routes.push(`/berita/${posts.items[0].slug}`);
  if (albums.items?.[0]) routes.push(`/kegiatan/${albums.items[0].slug}`);
  return routes;
}

/** Menjalankan server hasil build pada port tersendiri dengan env tertentu. */
export async function startServer({ port, env = {} }) {
  const child = spawn(process.execPath, ['dist/server/entry.mjs'], {
    cwd: ROOT,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error(`Server berhenti:\n${output}`);
    try {
      await fetch(`${url}/robots.txt`);
      return { url, stop: () => child.kill(), output: () => output };
    } catch {
      await sleep(100);
    }
  }
  child.kill();
  throw new Error(`Server tidak siap di ${url}:\n${output}`);
}

/** Memuat semua gambar lazy dan menunggu sampai selesai, supaya tangkapan layar dan cek gambar lengkap. */
export async function loadAllImages(page) {
  await page.evaluate(async () => {
    const waitFor = (img) =>
      new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
        setTimeout(resolve, 8000);
      });
    const images = [...document.images].filter((img) => img.getAttribute('src'));
    for (const img of images) {
      img.loading = 'eager';
      img.decoding = 'sync';
    }
    await Promise.all(images.map((img) => (img.complete ? null : waitFor(img))));
    await Promise.all(images.map((img) => img.decode().catch(() => null)));
    // Gulir sekali sampai bawah agar peramban benar-benar melukis gambar di luar layar.
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    window.scrollTo(0, 0);
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
}

export const slugName = (route, width) =>
  `${(route === '/' ? 'beranda' : route.slice(1)).replace(/[/?=&]+/g, '_')}-${width}.png`;
