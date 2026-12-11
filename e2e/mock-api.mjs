// API tiruan untuk uji tampilan dengan teks sangat panjang. Meneruskan ke API asli lalu
// memperpanjang nama dan judul di jawaban. Tidak mengubah data apa pun di backend.
import { createServer } from 'node:http';

const LONG_SCHOOL = 'Sekolah Dasar Negeri 1 Sukamaju Kecamatan Sukamaju Kabupaten Contoh Raya';
const LONG_SUFFIX = ' bersama Orang Tua, Guru, Komite Sekolah, dan Seluruh Warga Desa Sukamaju yang Peduli Pendidikan';
const LONG_WORD = 'Pemberdayaanmasyarakatdesasukamajuuntukpendidikan';

function stretch(value, key) {
  if (Array.isArray(value)) return value.map((item) => stretch(item, key));
  if (value === null || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === 'school' && v && typeof v === 'object') out[k] = { ...v, name: LONG_SCHOOL };
    else if (k === 'title' && typeof v === 'string' && key !== 'page') out[k] = v + LONG_SUFFIX;
    else if (k === 'name' && typeof v === 'string') out[k] = `${v} Wijayakusuma Pranoto Hadiningrat, S.Pd., M.Pd.`;
    else if (k === 'position' && typeof v === 'string') out[k] = `${v} dan Koordinator Kegiatan Ekstrakurikuler`;
    else if (k === 'excerpt' && typeof v === 'string') out[k] = `${v} ${LONG_WORD} ${v}`;
    else if (k === 'address' && typeof v === 'string' && v) out[k] = `${v}, Provinsi Jawa Barat 40000, Indonesia (masuk gang sebelah balai desa)`;
    else out[k] = stretch(v, k);
  }
  return out;
}

/** PPDB ditutup dan tanpa foto hero: keadaan lain dari data yang sama, tanpa mengubah backend. */
export function closedNoHero(value) {
  if (Array.isArray(value)) return value.map(closedNoHero);
  if (value === null || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === 'settings' && v && typeof v === 'object') out[k] = { ...v, ppdbOpen: false, heroMedia: null };
    else out[k] = closedNoHero(v);
  }
  return out;
}

/** transform: pengubah jawaban JSON. Bawaan: memperpanjang teks (stretch). */
export function startMockApi({ port, upstream, transform }) {
  const server = createServer(async (req, res) => {
    const response = await fetch(upstream + req.url);
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('application/json')) {
      res.writeHead(response.status, { 'content-type': type });
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const isPage = /\/pages\//.test(req.url ?? '');
    const json = await response.json();
    const body = transform ? transform(json) : stretch(json, isPage ? 'page' : undefined);
    res.writeHead(response.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${port}`, stop: () => server.close() })));
}
