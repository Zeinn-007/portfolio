import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Site-wide details. Fill in the links when you have them; anything left as
 * null is shown as "coming soon" instead of a broken link.
 */
export const site = {
  name: 'Zein Nagdy',
  email: 'zein.nagdy007@gmail.com',
  description:
    'Zein Nagdy, second-year Mechatronics Engineering student at Toronto Metropolitan University. Robots, CAD and design projects.',
  linkedin: 'https://www.linkedin.com/in/zein-nagdy' as string | null,
  github: null as string | null, // e.g. 'https://github.com/…'
  /** True once public/resume.pdf exists. */
  hasResume: existsSync(join(process.cwd(), 'public', 'resume.pdf')),
};

/** Prefix an internal path with the deploy base (needed on GitHub Pages project sites). */
export function url(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return base + (path.startsWith('/') ? path : '/' + path);
}
