# kelas-web

Website publik sekolah untuk KELAS (Kelola Layanan dan Akademik Sekolah). Isi dikelola admin lewat menu
"Situs web" di aplikasi KELAS dan dibaca dari API publik backend (`/api/public/*`). Website ini hanya menampilkan.

Astro 7 (render di server, adaptor Node mandiri), TypeScript ketat, Tailwind CSS 4, daisyUI 5.
Nyaris tanpa JavaScript di peramban: hanya merapikan menu HP, lightbox galeri, salin tautan, dan tombol cetak.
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
| `node e2e/shots-variants.mjs <folder>` | Tangkapan layar sekolah kosong (`sd-lain`), teks sangat panjang, PPDB ditutup tanpa foto hero |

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
  components/   Header, Footer, Hero, Section, SectionTitle, Curve, ArcBadge, StatsBand, Marquee, PrincipalQuote,
                Container, PostCard, AlbumCard, StaffCard, Badge, Pagination, RichText, Lightbox, EmptyState, Seo, dan lainnya
  lib/          config (env), api (klien bertipe + batas waktu + cache), schemas (bentuk jawaban API),
                richtext, format, seo, security, headers, site, home (logika tampilan beranda)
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

Gerakan memakai CSS murni (tanpa JavaScript): masuk bertahap di hero dan kepala halaman, isi muncul saat digulir,
bulatan ikon beranda masuk bergelombang, kartu terangkat saat disorot, foto latar pita bergeser pelan (parallax),
angka berhitung naik saat terlihat (`@property` + `attr()` bertipe + `animation-timeline: view()`; angka akhir sudah
ada di HTML), kepala halaman yang menyusut menjadi bilah lekat saat digulir (layar lebar), transisi antarhalaman, dan
menu HP yang turun halus. Satu-satunya gerakan tanpa henti adalah pita berjalan; ia berhenti saat disorot atau difokus
dan punya tombol Jeda (kotak centang, jalan tanpa JavaScript). Semuanya mati bila pengunjung meminta gerakan
dikurangi, dan halaman tetap utuh di peramban tanpa dukungan. Uji: `npm run e2e:motion` (server dev atau start).

## Sistem visual

- Warna KELAS: biru nila (utama), hijau mint, kuning mentari (aksen), latar krem; terakota (`text-warm`) untuk ikon
  garis dan label kecil.
- Judul besar memakai serif sistem (`font-display`: Iowan/Charter, Palatino Linotype, Noto Serif), isi tetap sans sistem.
  Tanpa font dari internet.
- Pola: bilah info + kartu kepala halaman yang melayang (`Header`), pembatas melengkung (`Curve`) dengan bulatan ikon
  di tengahnya (`ArcBadge`), judul bagian di tengah dengan kata beraksen (`SectionTitle`), pita angka (`StatsBand`),
  pita berjalan (`Marquee`), sambutan kepala sekolah (`PrincipalQuote`), dan pita ajakan di atas kaki halaman.
- Isi beranda hanya dari data API: angka dari `stats` (pita tampil bila minimal 3 angka), kartu PPDB dari dua daftar
  pertama halaman PPDB, sambutan dari profil guru berjabatan Kepala Sekolah dan paragraf awal halaman profil.
  Logikanya di `src/lib/home.ts` dan teruji.
- Tangkapan layar: `SHOTS_REDUCED=1` membuat isi yang muncul saat digulir ikut terlihat pada tangkapan satu halaman.
