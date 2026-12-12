// @ts-check
import { defineConfig } from 'astro/config';

// On GitHub Pages the workflow passes SITE_URL (e.g. https://user.github.io) and
// BASE_PATH (e.g. /portfolio, or empty for a user.github.io repo).
// Locally both fall back to the root.
const site = process.env.SITE_URL || 'http://localhost:4321';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
});
