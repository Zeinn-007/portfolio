import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Projects come from content/projects.json (one object per project).
 * A bad entry fails `astro build` with a message naming the field.
 */
const projects = defineCollection({
  loader: file('content/projects.json'),
  schema: z
    .object({
      id: z.string().regex(/^[a-z0-9-]+$/, 'id must be lowercase letters, numbers or dashes'),
      title: z.string().min(1),
      /** Optional short name for the Home status bar, e.g. "ARGUS rover". Defaults to the title before " — ". */
      shortTitle: z.string().optional(),
      course: z.string().min(1),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
      featured: z.boolean().default(false),
      tags: z.array(z.enum(['CAD', 'Embedded', 'Design'])).min(1),
      /** "/images/<file>" — the file lives in src/assets/images/. Empty string = no picture. */
      image: z.union([z.literal(''), z.string().regex(/^\/images\/[^/]+\.(png|jpe?g|webp|avif)$/i, 'image must look like /images/name.png')]),
      imageAlt: z.string(),
      imageStyle: z.enum(['stage', 'sketch']),
      /** Optional caption under the Home pedestal, e.g. "As-built CAD". */
      caption: z.string().optional(),
      summary: z.string().min(1),
      detail: z.string().min(1),
      /** Optional longer write-up: titled sections, each with a paragraph (text), bullets (points) or both. */
      sections: z
        .array(
          z
            .object({ title: z.string().min(1), text: z.string().min(1).optional(), points: z.array(z.string().min(1)).min(1).optional() })
            .refine((s) => s.text || s.points, { message: 'a section needs text or points' }),
        )
        .default([]),
      role: z.string().min(1),
      stats: z.array(z.object({ value: z.string().min(1), label: z.string().min(1) })).max(3).default([]),
      stack: z.array(z.string().min(1)).default([]),
      team: z.string().min(1),
    })
    .refine((p) => p.image === '' || p.imageAlt.trim().length > 0, {
      message: 'imageAlt is required when image is set',
      path: ['imageAlt'],
    }),
});

export const collections = { projects };
