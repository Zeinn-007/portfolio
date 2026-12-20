// @ts-check
import { defineConfig } from 'astro/config';

// On GitHub Pages the workflow passes SITE_URL (e.g. https://user.github.io) and
// BASE_PATH (e.g. /portfolio, or empty for a user.github.io repo).
// Locally both fall back to the root.
const site = process.env.SITE_URL || 'http://localhost:4321';
const base = process.env.BASE_PATH || '/';
const b = base.replace(/\/$/, '');

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  // The site is one scrolling page now; old page URLs jump to their section.
  redirects: {
    '/work': `${b}/#works`,
    '/garage': `${b}/#garage`,
    '/about': `${b}/#about`,
    '/contact': `${b}/#contact`,
  },
});
