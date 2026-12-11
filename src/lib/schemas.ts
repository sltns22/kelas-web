/**
 * Bentuk jawaban API publik KELAS (/api/public/*), sesuai kelas-backend/src/modules/site.
 * Jawaban divalidasi saat diterima, jadi tipe di bawah memang dijamin saat dipakai halaman.
 * Kolom tambahan dari backend diabaikan agar website tidak rusak saat API bertambah.
 */
import { z } from 'zod';

export const mediaRefSchema = z.object({
  id: z.uuid(),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const postKindSchema = z.enum(['berita', 'pengumuman']);

export const schoolSchema = z.object({ name: z.string(), level: z.string(), slug: z.string() });

export const settingsSchema = z.object({
  tagline: z.string(),
  heroTitle: z.string(),
  heroSubtitle: z.string(),
  heroMedia: mediaRefSchema.nullable(),
  address: z.string(),
  phone: z.string(),
  whatsapp: z.string(),
  email: z.string(),
  mapsUrl: z.string(),
  facebookUrl: z.string(),
  instagramUrl: z.string(),
  youtubeUrl: z.string(),
  ppdbOpen: z.boolean(),
  /** Opsional agar website tetap jalan dengan API versi lama. */
  foundedYear: z.number().int().nullable().optional(),
});

/** Angka agregat beranda. Opsional: API lama tidak mengirimnya, dan pita angka tidak tampil. */
export const homeStatsSchema = z.object({
  students: z.number().int().nonnegative(),
  staff: z.number().int().nonnegative(),
  achievements: z.number().int().nonnegative(),
  albums: z.number().int().nonnegative(),
  posts: z.number().int().nonnegative(),
});

export const postSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  kind: postKindSchema,
  title: z.string(),
  excerpt: z.string(),
  publishedAt: z.string().nullable(),
  updatedAt: z.string(),
  cover: mediaRefSchema.nullable(),
});

export const postDetailSchema = postSummarySchema.extend({ body: z.string() });

export const albumSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  eventDate: z.string(),
  photoCount: z.number().int(),
  cover: mediaRefSchema.nullable(),
});

export const albumDetailSchema = albumSummarySchema.extend({
  photos: z.array(z.object({ media: mediaRefSchema, caption: z.string() })),
});

export const staffSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  position: z.string(),
  bio: z.string(),
  photo: mediaRefSchema.nullable(),
});

export const achievementSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string(),
  year: z.number().int(),
  level: z.string(),
  media: mediaRefSchema.nullable(),
});

export const sitePageSchema = z.object({ slug: z.string(), title: z.string(), body: z.string() });

export const siteInfoSchema = z.object({ school: schoolSchema, settings: settingsSchema });

export const homeSchema = siteInfoSchema.extend({
  posts: z.array(postSummarySchema),
  albums: z.array(albumSummarySchema),
  achievements: z.array(achievementSchema),
  stats: homeStatsSchema.optional(),
});

const paged = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int(), page: z.number().int(), pageSize: z.number().int() });

export const postListSchema = paged(postSummarySchema);
export const albumListSchema = paged(albumSummarySchema);
export const staffListSchema = z.array(staffSchema);
export const achievementListSchema = z.array(achievementSchema);

export const SITE_PAGE_SLUGS = ['profil', 'visi-misi', 'ppdb'] as const;

export type MediaRef = z.infer<typeof mediaRefSchema>;
export type PostKind = z.infer<typeof postKindSchema>;
export type School = z.infer<typeof schoolSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type SiteInfo = z.infer<typeof siteInfoSchema>;
export type Home = z.infer<typeof homeSchema>;
export type HomeStats = z.infer<typeof homeStatsSchema>;
export type PostSummary = z.infer<typeof postSummarySchema>;
export type PostDetail = z.infer<typeof postDetailSchema>;
export type AlbumSummary = z.infer<typeof albumSummarySchema>;
export type AlbumDetail = z.infer<typeof albumDetailSchema>;
export type Staff = z.infer<typeof staffSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type SitePage = z.infer<typeof sitePageSchema>;
export type SitePageSlug = (typeof SITE_PAGE_SLUGS)[number];
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };
