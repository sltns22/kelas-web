# kelas-web

Website publik sekolah untuk KELAS (Kelola Layanan dan Akademik Sekolah). Isi dikelola admin lewat menu
"Situs web" di aplikasi KELAS dan dibaca dari API publik backend (`/api/public/*`). Website ini hanya menampilkan.

Astro 7 (render di server, adaptor Node mandiri), TypeScript ketat, Tailwind CSS 4, daisyUI 5.
Nyaris tanpa JavaScript di peramban: hanya menu HP, lightbox galeri, salin tautan, dan tombol cetak.
Semua tetap bisa dipakai tanpa JavaScript.

## Menjalankan saat pengembangan

Butuh Node 24 atau lebih baru dan backend KELAS yang jalan di `http://127.0.0.1:3000`.

```
npm ci
cp .env.example .env      # opsional; tanpa .env dipakai nilai bawaan
npm run dev               # http://localhost:4321
```

## Variabel lingkungan

Divalidasi saat server mulai. Nilai yang salah menghentikan proses dengan pesan yang jelas.

| Nama | Bawaan | Arti |
|---|---|---|
| `SCHOOL_SLUG` | `sd-negeri-demo` | Slug sekolah di backend |
| `API_URL` | `http://127.0.0.1:3000` | Alamat backend KELAS, tanpa `/api` |
| `APP_URL` | `http://localhost:5173` | Alamat aplikasi KELAS untuk tombol "Masuk aplikasi" |
| `SITE_URL` | `http://localhost:4321` | Alamat publik website, untuk canonical, Open Graph, sitemap, RSS |
| `LIST_PAGE_SIZE` | kosong (berita 9, kegiatan 12) | Butir per halaman daftar, 1 sampai 30 |
| `HOST`, `PORT` | `localhost`, `4321` | Alamat dengar server produksi |

## Perintah

| Perintah | Isi |
|---|---|
| `npm run build` | Build ke `dist/` |
| `npm start` | Menjalankan `dist/server/entry.mjs` (membaca `.env` bila ada) |
| `npm run typecheck` | `astro check` |
| `npm run lint` | ESLint |
| `npm test` | Tes unit (`node:test`) |
| `npm run e2e` | Uji peramban (Microsoft Edge) terhadap hasil build; jalankan `npm run build` dulu |
| `npm run shots -- <folder>` | Tangkapan layar semua rute pada lebar 1570, 1280, 390 dari server dev |
| `node e2e/shots-variants.mjs <folder>` | Tangkapan layar sekolah kosong (`sd-lain`) dan teks sangat panjang |

Uji peramban hanya membaca data. Untuk memastikan gambar draf tidak bocor, ia mengambil satu id gambar
album draf lewat `docker exec kelas-dev-db-1 psql` (SELECT saja) atau dari `E2E_DRAFT_MEDIA_ID`.

## Rute

`/`, `/profil`, `/visi-misi`, `/berita` (`?kind=berita|pengumuman`, `?page=`), `/berita/[slug]`, `/kegiatan` (`?page=`),
`/kegiatan/[slug]`, `/guru`, `/prestasi`, `/ppdb`, `/kontak`, `/sitemap.xml`, `/robots.txt`, `/feed.xml`,
`/media/[uuid]`, halaman 404 dan 503.

`/media/<uuid>` meneruskan gambar dari API publik agar satu asal dengan website. Di produksi Caddy sebaiknya
melayani `/media/*` langsung dari `API_URL/api/public/media/*`; bentuk alamatnya sama.

## Struktur

```
src/
  pages/        rute (Astro) dan endpoint (sitemap, robots, feed, media)
  layouts/      Base.astro: satu layout untuk semua halaman
  components/   Header, Footer, Hero, Section, Container, PostCard, AlbumCard, StaffCard, Badge,
                Pagination, RichText, Lightbox, EmptyState, Seo, dan lainnya
  lib/          config (env), api (klien bertipe + batas waktu + cache), schemas (bentuk jawaban API),
                richtext, format, seo, security, headers, site
  styles/       global.css: tema daisyUI "kelas-web"
  middleware.ts header keamanan, Cache-Control, kompresi gzip
e2e/            uji peramban, tangkapan layar, API tiruan untuk teks panjang
```

## Perilaku penting

- API mati atau lebih lambat dari 5 detik: halaman 503 ramah dengan `Retry-After`, tanpa rincian galat.
- Sekolah, berita, atau album tidak dikenal: 404. Parameter `page` dan `kind` divalidasi.
- Jawaban API divalidasi dengan Zod dan disimpan di memori 60 detik (maksimal 300 butir).
- Halaman: `Cache-Control: public, max-age=60, stale-while-revalidate=300`; gzip untuk HTML dan XML.
- CSP ketat tanpa `unsafe-inline` (hanya di build produksi; server dev memakai skrip sisipan Vite).

## Docker

```
docker build -t kelas-web .
docker run --rm -p 4321:4321 -e API_URL=http://api:3000 -e SITE_URL=https://sekolah.sch.id \
  -e APP_URL=https://kelas.sekolah.sch.id kelas-web
```

Image `node:24-slim`, pengguna non-root `node`, `HOST=0.0.0.0`, `PORT=4321`.

## Gerakan

Gerakan memakai CSS murni (tanpa JavaScript): masuk bertahap di hero dan kepala halaman, isi muncul saat digulir, bayangan kepala halaman saat digulir, transisi antarhalaman, dan menu HP yang turun halus. Semuanya mati bila pengunjung meminta gerakan dikurangi, dan halaman tetap utuh di peramban tanpa dukungan. Uji: `npm run e2e:motion`.
