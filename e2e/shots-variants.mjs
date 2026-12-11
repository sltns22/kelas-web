// Tangkapan layar keadaan khusus dari hasil build: sekolah tanpa konten (sd-lain) dan teks sangat panjang.
// Pakai: node e2e/shots-variants.mjs <folder-keluaran>
import { spawn } from 'node:child_process';
import { startMockApi } from './mock-api.mjs';
import { ROOT, startServer } from './lib.mjs';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Pakai: node e2e/shots-variants.mjs <folder-keluaran>');
  process.exit(1);
}
const API = process.env.SHOTS_API ?? 'http://127.0.0.1:3000';
const mock = await startMockApi({ port: 4699, upstream: API });
const empty = await startServer({ port: 4620, env: { SCHOOL_SLUG: 'sd-lain' } });
const long = await startServer({ port: 4621, env: { API_URL: mock.url } });

// Harus asinkron: API tiruan berjalan di proses ini, jadi event loop tidak boleh diblokir.
const run = (base, prefix, routes, school) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['e2e/shots.mjs', outDir], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, SHOTS_BASE: base, SHOTS_PREFIX: prefix, SHOTS_ROUTES: routes, SHOTS_SCHOOL: school, SHOTS_API: API },
    });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`shots.mjs keluar dengan kode ${code}`))));
  });

try {
  await run(empty.url, 'kosong-', '/,/berita,/kegiatan,/guru,/prestasi,/ppdb,/kontak,/profil', 'sd-lain');
  await run(long.url, 'panjang-', '/,/berita,/berita/murid-kelas-4-panen-sayur-dari-kebun-sekolah,/kegiatan,/kegiatan/belajar-di-kebun-sekolah,/guru,/prestasi,/kontak', 'sd-negeri-demo');
} finally {
  empty.stop();
  long.stop();
  mock.stop();
}
