import type { CollectionEntry } from 'astro:content';
import { getMoonInfo } from './moon';
import { postCategories, readingTime } from './format';

/** Everything the blog cards, featured slot and logbook view need to know about a post. */
export function postMeta(post: CollectionEntry<'blog'>) {
  const d = post.data;
  // The night it happened (if logged), otherwise the publish date. Phase is evaluated at ~9pm.
  const night = new Date(d.log?.observed ?? d.pubDate);
  night.setHours(21, 0, 0, 0);
  const moon = getMoonInfo(night);
  return {
    category: postCategories[d.category] ?? d.category,
    minutes: readingTime(post.body),
    night,
    moon,
    moonPct: Math.round(moon.illumination * 100),
    hasLog: Boolean(d.log),
  };
}
