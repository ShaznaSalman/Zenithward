import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(astro|mdx?|json)$/.test(f));

it('links to lessons, posts and photos all lead somewhere', () => {
  const broken: string[] = [];
  for (const f of files) {
    for (const [, kind, id] of readFileSync(join('src', f), 'utf8').matchAll(/["'(]\/(learn|blog|gallery)\/([a-z0-9/-]+?)\/?(?:#[^"')]*)?["')]/g)) {
      const base = join('src/content', kind, id);
      const file = [`${base}.md`, `${base}.mdx`].find((p) => existsSync(p));
      if (!file || /^draft: true/m.test(readFileSync(file, 'utf8'))) broken.push(`${f} → /${kind}/${id}/`);
    }
  }
  expect(broken).toEqual([]);
});
