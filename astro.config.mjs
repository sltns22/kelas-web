import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

/**
 * Astro memuat halaman dan middleware saat permintaan pertama, jadi env yang salah baru ketahuan nanti.
 * Plugin ini membuat entry server mengimpor src/lib/config.ts lebih dulu: env salah = proses langsung berhenti.
 */
function validateEnvOnStart() {
  return {
    name: 'kelas-web:validate-env-on-start',
    generateBundle(_options, bundle) {
      const entry = bundle['entry.mjs'];
      if (entry?.type !== 'chunk') return;
      const configChunk = Object.values(bundle).find(
        (chunk) => chunk.type === 'chunk' && chunk.moduleIds.some((id) => id.replaceAll('\\', '/').endsWith('/src/lib/config.ts')),
      );
      if (!configChunk) throw new Error('src/lib/config.ts tidak ditemukan di bundel server');
      entry.code = `import './${configChunk.fileName}';\n${entry.code}`;
    },
  };
}

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  trailingSlash: 'never',
  compressHTML: true,
  devToolbar: { enabled: false },
  // CSS dan JS selalu berkas terpisah: CSP melarang skrip dan gaya sisipan.
  build: { inlineStylesheets: 'never' },
  vite: {
    plugins: [tailwindcss(), validateEnvOnStart()],
    build: { assetsInlineLimit: 0 },
  },
});
