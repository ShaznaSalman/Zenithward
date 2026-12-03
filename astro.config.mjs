// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

/*
 * The site's public address, used for the sitemap, RSS feed and link previews. Hosts provide it
 * automatically when they build (Netlify, Vercel, Cloudflare Pages). With your own domain, set
 * SITE_URL in the host's settings, e.g. https://zenithward.example
 */
const env = process.env;
const SITE_URL =
  env.SITE_URL ||
  (env.NETLIFY && env.URL) ||
  (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  env.CF_PAGES_URL ||
  'http://localhost:4321';

export default defineConfig({
  site: SITE_URL,
  // keep the single space between inline elements on separate lines
  compressHTML: true,
  integrations: [mdx(), sitemap({ filter: (page) => !/\/(offline|sw\.js)\/?$/.test(page) })],
  markdown: {
    shikiConfig: { theme: 'github-dark' },
  },
});
