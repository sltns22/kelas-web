import { z } from 'zod';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LIST_PAGE_SIZE = 30;

const httpUrl = z
  .url({ protocol: /^https?$/, error: 'harus alamat lengkap yang diawali http:// atau https://' })
  .transform((value) => value.replace(/\/+$/, ''));

const configSchema = z.object({
  SCHOOL_SLUG: z.string().max(80).regex(SLUG_PATTERN, 'hanya huruf kecil, angka, dan tanda hubung').default('sd-negeri-demo'),
  API_URL: httpUrl.default('http://127.0.0.1:3000'),
  APP_URL: httpUrl.default('http://localhost:5173'),
  SITE_URL: httpUrl.default('http://localhost:4321'),
  INTERNAL_API_KEY: z.string().min(32, 'minimal 32 karakter').optional(),
  LIST_PAGE_SIZE: z.coerce.number().int().min(1).max(MAX_LIST_PAGE_SIZE).optional(),
});

export interface Config {
  schoolSlug: string;
  apiUrl: string;
  appUrl: string;
  siteUrl: string;
  /** Kunci agar API tidak menghitung permintaan website dalam batas laju pengunjung. */
  internalApiKey: string | undefined;
  listPageSize: number | undefined;
}

type EnvSource = Record<string, string | undefined>;

/** Nilai kosong dianggap tidak diisi, supaya baris "API_URL=" di .env memakai bawaan. */
function withoutEmpty(env: EnvSource): EnvSource {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''));
}

/** Membaca dan memvalidasi variabel lingkungan. Melempar galat yang mudah dibaca bila salah. */
export function parseConfig(env: EnvSource): Config {
  const result = configSchema.safeParse(withoutEmpty(env));
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Konfigurasi website tidak valid:\n${problems}`);
  }
  const value = result.data;
  return {
    schoolSlug: value.SCHOOL_SLUG,
    apiUrl: value.API_URL,
    appUrl: value.APP_URL,
    siteUrl: value.SITE_URL,
    internalApiKey: value.INTERNAL_API_KEY,
    listPageSize: value.LIST_PAGE_SIZE,
  };
}

export const config: Config = parseConfig(process.env);
