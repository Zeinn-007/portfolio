import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';

export type Project = CollectionEntry<'projects'>['data'];

// Every image in src/assets/images, keyed by "/images/<file>" (the form used in projects.json).
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/images/*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
});
const images: Record<string, ImageMetadata> = {};
for (const [path, mod] of Object.entries(files)) {
  images['/images/' + path.split('/').pop()] = mod.default;
}

/** Resolve "/images/x.png" to an optimisable image. Fails the build if the file is missing. */
export function projectImage(src: string): ImageMetadata | null {
  if (!src) return null;
  const img = images[src];
  if (!img) {
    throw new Error(
      `projects.json points to "${src}", but there is no src/assets${src}. Add the file or fix the path.`,
    );
  }
  return img;
}

/** All projects, newest first. */
export async function getProjects(): Promise<Project[]> {
  const entries = await getCollection('projects');
  const list = entries.map((e) => e.data).sort((a, b) => b.date.localeCompare(a.date));
  list.forEach((p) => projectImage(p.image)); // validate image paths at build time
  return list;
}

/** The featured project, or the newest one if none is featured. */
export function pickFeatured(list: Project[]): Project {
  return list.find((p) => p.featured) ?? list[0];
}

export function shortTitle(p: Project): string {
  return p.shortTitle ?? p.title.split(' — ')[0];
}
