import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { qaCategories } from './lib/format';

/*
 * The admin (/admin/) may save a blank optional field as "" or null. These helpers treat both
 * as "not set", so an empty box in the editor never breaks the build.
 */
const blank = (v: unknown) => (v === '' || v === null ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(blank, s.optional());
const list = <T extends z.ZodType>(s: T) => z.preprocess((v) => blank(v) ?? [], z.array(s));
const flag = z.preprocess(blank, z.boolean().default(false));
const num = (fallback: number) => z.preprocess(blank, z.number().default(fallback));

/** Blog posts: imaging sessions, gear reviews, observing logs. */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: opt(z.coerce.date()),
    cover: opt(z.string()),
    tags: list(z.string()),
    /** What kind of post this is: drives the filters and the label on each card */
    category: z.preprocess(blank, z.enum(['observing-log', 'imaging', 'gear', 'guide']).default('guide')),
    /** Pin a post to the big "featured" slot on /blog/ (otherwise the newest post is featured) */
    featured: flag,
    /** Team member who wrote it (a file name in src/content/team, without .md) */
    author: opt(reference('team')),
    /** Optional observing details, shown as a logbook strip. The Moon phase is calculated from the date. */
    log: opt(
      z.object({
        observed: opt(z.coerce.date()),
        target: opt(z.string()),
        location: opt(z.string()),
        bortle: opt(z.number().int().min(1).max(9)),
        seeing: opt(z.string()),
        equipment: opt(z.string()),
      }),
    ),
    draft: flag,
  }),
});

/** Gallery entries: one file per astrophoto, with capture details. */
const gallery = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/gallery' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: opt(z.coerce.date()),
    /** Path under public/, e.g. /images/space/moon.jpg. Credit is looked up in src/data/image-credits.json */
    image: z.string(),
    /** Lower numbers appear first in the gallery */
    order: num(100),
    target: z.string(),
    category: z.enum(['deep-sky', 'planetary', 'lunar', 'solar', 'milky-way', 'nightscape']),
    featured: flag,
    /** Team member who took it, if it's your own photo */
    photographer: opt(reference('team')),
    location: opt(z.string()),
    bortle: opt(z.number().int().min(1).max(9)),
    equipment: z.preprocess(
      (v) => blank(v) ?? {},
      z.object({
        telescope: opt(z.string()),
        camera: opt(z.string()),
        mount: opt(z.string()),
        filters: opt(z.string()),
      }),
    ),
    acquisition: z.preprocess(
      (v) => blank(v) ?? {},
      z.object({
        totalIntegration: opt(z.string()),
        subExposure: opt(z.string()),
        frames: opt(z.number().int()),
        isoOrGain: opt(z.string()),
      }),
    ),
    processing: list(z.string()),
  }),
});

/** Learning paths, defined in a JSON data file. */
const paths = defineCollection({
  loader: file('src/data/learning-paths.json', {
    parser: (text) => JSON.parse(text).paths,
  }),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
    icon: z.string(),
    description: z.string(),
    order: z.number(),
  }),
});

/** Lessons: each one belongs to a learning path. */
const learn = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/learn' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    path: reference('paths'),
    order: z.number(),
    minutes: z.number().int().optional(),
    draft: z.boolean().default(false),
  }),
});

/** Team members: one profile per person. Posts, photos, workshops and answers link back here. */
const team = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/team' }),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    /** Path under public/, e.g. /images/uploads/jane.jpg */
    avatar: opt(z.string()),
    location: opt(z.string()),
    /** One or two sentences for cards; the Markdown body is the full story */
    bio: z.string(),
    gear: list(z.string()),
    links: list(z.object({ label: z.string(), url: z.url() })),
    order: num(100),
    draft: flag,
  }),
});

/**
 * A local "wall-clock" time at the venue, e.g. 2026-12-20T19:30. Kept as written (stored as UTC
 * and always displayed in UTC), so a build server in another time zone never shifts it.
 * Front matter parses unquoted timestamps without an offset as UTC already, so those pass through.
 */
const wallTime = z.union([z.date(), z.string()]).transform((v, ctx) => {
  if (v instanceof Date) return v;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) {
    ctx.addIssue({ code: 'custom', message: 'Use a date and time like 2026-12-20T19:30' });
    return z.NEVER;
  }
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)));
});

/** Workshops, talks and observing sessions the team runs. */
const workshops = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/workshops' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    start: wallTime,
    end: opt(wallTime),
    venue: z.string(),
    online: flag,
    level: z.preprocess(blank, z.enum(['All levels', 'Beginner', 'Intermediate', 'Advanced']).default('All levels')),
    price: z.preprocess(blank, z.string().default('Free')),
    capacity: opt(z.number().int().positive()),
    /** Where people sign up (Google Form, Eventbrite, Meetup…). Leave empty until sign-ups open. */
    signupUrl: opt(z.url()),
    cover: opt(z.string()),
    hosts: list(reference('team')),
    /** Photos from the day, shown once the workshop is over */
    photos: list(z.object({ src: z.string(), caption: opt(z.string()) })),
    draft: flag,
  }),
});

/** Questions & answers. The question is the title; the Markdown body is the answer. */
const qa = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/qa' }),
  schema: z.object({
    question: z.string(),
    category: z.enum(qaCategories),
    answeredBy: opt(reference('team')),
    date: opt(z.coerce.date()),
    order: num(100),
    draft: flag,
  }),
});

export const collections = { blog, gallery, paths, learn, team, workshops, qa };
