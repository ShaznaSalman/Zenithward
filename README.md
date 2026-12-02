# Zenithward

An astronomy and astrophotography website: **gallery**, **blog**, **learning paths** and **interactive tools**.
Built with [Astro](https://astro.build). Static, fast and free to host.

> *Zenithward*: towards the zenith, the point straight overhead. The name, logo (`public/favicon.svg`, the header mark in `src/components/Header.astro`) and fonts are placeholders; the name is set in `src/data/site.json`.

## Quick start

```bash
npm install      # first time only
npm run dev      # start the local dev server → http://localhost:4321
npm run build    # type-check + build the production site into dist/
npm run preview  # preview the production build locally
```

## Project structure

```
astro-site/
├── astro.config.mjs          # Astro config (site URL, integrations)
├── package.json              # dependencies & scripts
├── tsconfig.json             # TypeScript config + import aliases (@components, @data, …)
├── public/                   # static files served as-is
│   ├── favicon.svg
│   └── images/
│       └── space/            # NASA/ESA/ESO/CC images (credited in src/data/image-credits.json)
└── src/
    ├── content.config.ts     # schemas for all content (validates your frontmatter)
    ├── content/              # ✍️ ALL YOUR WRITING LIVES HERE
    │   ├── blog/             # blog posts (.md or .mdx)
    │   ├── gallery/          # one .md file per photo, with capture details
    │   └── learn/            # lessons, grouped in folders by learning path
    │       ├── beginner/
    │       ├── telescopes/
    │       ├── astrophotography/
    │       └── processing/
    ├── data/                 # ⚙️ JSON SETTINGS & DATA
    │   ├── site.json         # site name, tagline, author, social links
    │   ├── navigation.json   # header & footer menu links
    │   ├── learning-paths.json # the 4 learning paths (title, level, icon, order)
    │   ├── gear.json         # your telescopes/cameras/mounts (also powers the FOV tool presets)
    │   ├── sky-events.json   # upcoming events shown on the home page
    │   ├── tools.json        # list of interactive tools
    │   ├── bortle-scale.json # data for the Bortle scale explorer
    │   ├── image-credits.json  # credit + licence + source for EVERY image (single source of truth)
    │   ├── cosmic-journey.json # stops on the home page's scroll-driven journey
    │   ├── targets.json        # Sky Atlas: RA/Dec, magnitude, size, star-hop steps for each target
    │   └── roadmap.json        # Learning roadmap stages, skills, gear, challenges, ranks
    ├── scripts/fx.ts         # site-wide motion: scroll reveals, decoding headings, tilt cards, comet progress bar
    ├── lib/sky.ts            # astronomy maths: sidereal time, altitude/azimuth, best viewing month
    ├── components/
    │   ├── Header.astro, Footer.astro, Starfield.astro, PostCard.astro, GalleryCard.astro
    │   ├── fx/               # ✨ the "wow" effects
    │   │   ├── GalaxyHero.astro    # interactive 3D particle galaxy (mouse tilt, scroll zoom)
    │   │   ├── CosmicJourney.astro # scroll-driven trip from the Moon to the deep field
    │   │   └── Eyepiece.astro      # telescope-eyepiece magnifier on gallery images
    │   └── tools/            # interactive widgets (usable inside .mdx posts!)
    │       ├── ExposureCalculator.astro
    │       ├── FovCalculator.astro
    │       ├── MoonPhase.astro
    │       └── BortleScale.astro
    ├── layouts/
    │   ├── BaseLayout.astro  # <head>, SEO tags, header/footer
    │   └── ToolLayout.astro  # shared layout for tool pages
    ├── lib/                  # helper functions (date formatting, moon maths)
    ├── pages/                # each file = a URL
    │   ├── index.astro       # /
    │   ├── about.astro       # /about/
    │   ├── blog/             # /blog/ and /blog/<post>/
    │   ├── gallery/          # /gallery/ and /gallery/<photo>/
    │   ├── learn/            # /learn/ and /learn/<path>/<lesson>/
    │   ├── tools/            # /tools/ and each tool page
    │   ├── rss.xml.ts        # /rss.xml feed
    │   └── 404.astro
    └── styles/global.css     # theme colours, layout, typography
```

## How to…

### Write a blog post
Create `src/content/blog/my-post.md`:

```md
---
title: "My Post Title"
description: "One-line summary shown on cards and in search results."
pubDate: 2026-11-20
cover: /images/blog/my-cover.jpg   # optional
tags: ["deep-sky", "gear"]
category: observing-log             # observing-log | imaging | gear | guide
featured: false                     # true = pin to the big slot on /blog/ (otherwise newest)
log:                                # optional: shows the logbook strip; Moon phase is automatic
  observed: 2026-11-19
  target: M31 · Andromeda Galaxy
  location: Back garden
  bortle: 5
  seeing: Good, 4/5
  equipment: 72 mm refractor, DSLR
draft: false                        # true = hidden from the site
---

Write your post here in **Markdown**.
```

Want an interactive widget inside the post? Name the file `.mdx` and import it:

```mdx
import ExposureCalculator from '@components/tools/ExposureCalculator.astro';

<ExposureCalculator />
```

### Add a photo to the gallery
1. Copy your image to `public/images/` (e.g. `public/images/mine/m42.jpg`; JPG/WebP, ~2000px wide is plenty).
2. Add an entry for it in `src/data/image-credits.json` (credit = your name).
3. Create `src/content/gallery/my-target.md` (copy an existing one as a template) and fill in the equipment, acquisition and processing details.
4. Set `featured: true` to show it on the home page, and `order` to control its position (the 1st and 9th tiles are the big ones).

### About the current images
The gallery currently shows **showcase images** from NASA, ESA, CSA, ESO and Gregory H. Revera, all used under their licences (CC BY 4.0, CC BY-SA 3.0 or NASA public domain) and credited on every page and at `/credits/`. Replace them with your own photos over time.

### Add a lesson
Create a file in the right path folder, e.g. `src/content/learn/beginner/03-binocular-astronomy.md`, with `path: beginner` and `order: 3` in the frontmatter. It appears automatically on `/learn/` with next/previous links.

### Add a Sky Atlas target
Add an object to `src/data/targets.json` with J2000 `ra` ("HH MM SS") and `dec` ("+DD MM SS"). The best viewing month, live altitude/azimuth and its point on the sky dome are all calculated automatically.

The dome is a real chart of the sky (`src/lib/skychart.ts`): 1,627 stars to magnitude 5 and the constellation figures (`src/data/sky/`, from the HYG database via [d3-celestial](https://github.com/ofrohn/d3-celestial), BSD licence), plus the Sun, Moon and planets from `astronomy-engine`. Positions include precession, nutation and refraction; faint stars drop out with twilight and near the horizon. The observing position comes from the device's location (asked for on the Atlas, kept only in the browser), coordinates typed in by hand, or a time-zone guess until one of those exists.

### Animation helpers (use on any element)
- `data-reveal` (or `="zoom" | "left" | "right" | "warp"`): animate in when scrolled into view (`style="--d:2"` staggers it)
- `data-scramble`: heading "decodes" from star glyphs
- `data-tilt="6"`: holographic 3D tilt toward the cursor
- Page-to-page "warp" transitions and gallery photo fly-ins use the browser's View Transitions API (Chrome/Edge/Safari; other browsers just navigate normally).

### Icons
All icons are thin-line SVGs in `src/lib/icons.ts`. Use them with `<Icon name="telescope" />` (`src/components/Icon.astro`). The `icon` fields in `tools.json`, `learning-paths.json` and `roadmap.json` are icon names (e.g. `"camera"`, `"galaxy"`). Add a new one by drawing on a 24×24 grid and adding it to the list.

Sky Atlas targets without a photo get an auto-drawn "finder plate" (`src/components/TargetPlate.astro`), sketched from the target's type.

### Interactive extras
- **Sky bar** (`src/components/SkyBar.astro` + `src/scripts/sky-now.ts`): sunset, darkness, Moon, bright planets and the next *visible* ISS pass, for the location saved in the Sky Atlas (otherwise a city guessed from the device's time zone). Uses `astronomy-engine` and `satellite.js` (v5, the pure-JS build) with live orbital elements from CelesTrak.
- **Soundscape** (`src/scripts/soundscape.ts`): generated with the Web Audio API, no audio files. Each Cosmic Journey stop has a `mood` in `cosmic-journey.json`.
- **Constellation cursor** (`src/scripts/constellation-cursor.ts`): hero areas only, mouse/trackpad only.
- **Light-pollution slider**: under every gallery photo (in `src/components/fx/Eyepiece.astro`).
- **Sky View** (`/sky/`, `src/scripts/skyview.ts`): a full-screen planetarium. On a computer you drag to look around and scroll to zoom. On a phone, *Point* follows the compass and gyroscope and *Camera* overlays the chart on the live camera. You can tap anything for details, *Find* guides you to an object with arrows, and *Align* corrects compass error. Sensors and camera need HTTPS (or localhost).
- **Sky calendar** (`/events/`, `src/lib/events.ts`): calculated, not typed in. It covers meteor-shower peaks (from IMO solar longitudes), new and full Moons (with names and supermoons), lunar and solar eclipses, planet oppositions, Mercury and Venus elongations, and equinoxes and solstices. Each one shows visibility from the visitor's location. Add your own events (club nights etc.) to `src/data/sky-events.json`. Bell reminders are browser notifications (`src/lib/reminders.ts`, with a background check in the service worker where supported). `/events.ics` is a subscribable calendar feed with alerts.
- **"Tell me if it clears tonight"** (`src/lib/watch.ts`): when the Tonight verdict says stay in or maybe, visitors can ask to be told if a clear dark spell of 2 hours or more appears in the forecast before sunrise. It's checked every 15 minutes while any page is open, and in the background by the service worker where Periodic Background Sync is available. Alerts with the site fully closed on every browser would need a push server.
- **ISS data** comes from CelesTrak, then wheretheiss.at, then `/iss-tle.json` (a copy saved at build time, ignored once it's 10 days old).
- **Live lessons:** `src/components/learn/` has the live panels used in the Sun & Moon path and in "The Planets This Month" and "How to Read a Star Chart" (planet visibility, Jupiter's moons, a practice star chart). Use them in any `.mdx` lesson.
- **Sky passport** (`/passport/`, `src/scripts/passport.ts`): "Log it" buttons on Atlas cards, stamps and badges, saved in the browser.
- **Installable app / offline**: `public/manifest.webmanifest`, icons in `public/`, and a service worker generated by `src/pages/sw.js.ts` (only registered on the built site, never in `npm run dev`). Pages listed in `PRECACHE` work offline; others fall back to `/offline/`.

### Change colours / theme
Edit the CSS variables at the top of `src/styles/global.css`. The red night-vision theme is under `:root[data-theme='red']`.

## Admin & team editing (workshops, Q&A, profiles)

The site has an editor at **`/admin/`** ([Sveltia CMS](https://github.com/sveltia/sveltia-cms)) for you and your team. It edits the same Markdown files as everything else, so the site stays static and free to host. Settings live in `public/admin/config.yml`; its fields mirror `src/content.config.ts`, so change both together.

What you can manage there:

| Section | Files | Shown at |
| --- | --- | --- |
| Workshops | `src/content/workshops/` | `/workshops/`, each workshop's page, and the home page while one is coming up |
| Q&A | `src/content/qa/` | `/qa/` (searchable, with a direct link to every answer) |
| Team | `src/content/team/` | `/team/` and a profile per person |
| Blog / findings, Gallery | `src/content/blog/`, `src/content/gallery/` | as before, now with an optional author / photographer that links to their profile |

Uploaded photos go to `public/images/uploads/`.

**Drafts:** anything with *Draft* ticked shows while you run `npm run dev` but is left out of the live site. The example profile (`your-name.md`) and example workshop start as drafts: edit them, then untick *Draft*.

**Workshop times** are local times at the venue, exactly as typed. "Add to calendar" downloads a calendar file at that time; past workshops move to *Past workshops* automatically (rebuild to update the list fully). Add photos from the day to show a recap.

**The "Ask us" button** on the Q&A page emails `contact.email` in `src/data/site.json`; if that's empty it links to your first social account.

### Editing on your own computer
1. `npm run dev`
2. Open **http://localhost:4321/admin/index.html** in **Chrome or Edge** (the local mode doesn't work in Firefox or Safari).
3. Click **Work with Local Repository** and choose this project folder. Changes are saved straight into the files.

### Letting the team edit online
1. Put the project on GitHub and deploy it (below). Set `repo:` in `public/admin/config.yml` to `your-account/your-repo`.
2. Add each team member as a collaborator on the GitHub repository.
3. Sign-in options at `/admin/`:
   - **Access token** (no setup): each person creates a GitHub fine-grained token with *Contents: read & write* on this repo and uses **Sign In Using Access Token**.
   - **Sign in with GitHub** (smoother): on Netlify, add a GitHub OAuth app under *Project configuration → Security → OAuth* (callback `https://api.netlify.com/auth/done`). On Cloudflare Pages, deploy [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth) as a free Worker and set `base_url:` under `backend:` in `config.yml` to its URL.
4. Each save becomes a commit, and the host rebuilds the site in a minute or two.

## Observer accounts (sign-in & sync across devices)

Visitors can create an **observer ID** (nickname + pixel avatar) from the header. Without accounts it's saved in their browser. With accounts switched on, they can **sign in by email link or Google**. Their ID, sky passport, passport number, roadmap progress and completed lessons are then saved to their account and restored on any device. Progress from before signing in is merged in, not lost. The code is in `src/lib/cloud.ts`.

It uses **[Supabase](https://supabase.com)** (free tier). To switch it on:

1. Create a free project at supabase.com.
2. **Database:** open *SQL Editor → New query*, paste the contents of `supabase/schema.sql`, and press *Run*. It creates the `observers` table with Row Level Security, so each person can only read and change their own row.
3. **Sign-in links:** in *Authentication → URL Configuration*, set *Site URL* to your live address. Under *Redirect URLs*, add `http://localhost:4321/**` and `https://your-domain/**`.
4. **Email sign-in** works straight away. Supabase's built-in email has a low hourly limit, so for a busy site add your own SMTP under *Authentication → Emails*.
5. **Google sign-in (optional):** in *Authentication → Providers → Google*, enable it and paste a Client ID and Secret from the Google Cloud Console (APIs & Services → Credentials → OAuth client, Web application). The authorised redirect URI there is the callback URL Supabase shows you, `https://<your-project>.supabase.co/auth/v1/callback`.
6. **Keys:** from *Project Settings → API*, copy the *Project URL* and the *anon public* key. Copy `.env.example` to `.env`, paste them in, and restart `npm run dev`. Add the same two variables in your host's environment settings (Cloudflare Pages / Netlify) for the live site.

The anon key is designed to be public; Row Level Security is what protects the data. Never put the *service_role* key in the site. `.env` is git-ignored.

## Deploying (free)

1. Push this folder to a GitHub repository.
2. Connect it to **Cloudflare Pages** or **Netlify** (build command `npm run build`, output folder `dist`).
3. Update `SITE_URL` in `astro.config.mjs` to your real domain.

Every push to GitHub will then rebuild and publish the site automatically.

## ⚠️ Upgrade note

This project uses **Astro 6** because your installed Node.js is v22.16. `npm audit` reports security advisories against Astro 6 that are fixed in Astro 7.4.7+. To upgrade:

1. Install Node.js **24 LTS** (or ≥ 22.23.4) from https://nodejs.org
2. Run `npm install astro@latest @astrojs/mdx@latest @astrojs/sitemap@latest @astrojs/rss@latest @astrojs/check@latest`
3. Run `npm run build` and fix anything the Astro 7 upgrade guide mentions.
