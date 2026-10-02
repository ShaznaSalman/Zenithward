// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// TODO: replace with your real domain once the site is deployed.
const SITE_URL = 'https://example.com';

export default defineConfig({
  site: SITE_URL,
  integrations: [mdx(), sitemap({ filter: (page) => !/\/(offline|sw\.js)\/?$/.test(page) })],
  markdown: {
    shikiConfig: { theme: 'github-dark' },
  },
});
