/** Check the wiki's flat Markdown articles and local WebP illustrations. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { parse } from 'yaml';
import { z } from 'zod';
import { externalTitle } from './player-terminology.ts';

const required = [
  'index',
  'controls-and-ui',
  'combat',
  'chassis-profiles',
  'items-and-rarities',
  'augmentations',
  'enemy-affixes-and-scaling',
  'zones-and-clearance',
  'outpost-services',
];
const requiredShots = [
  'combat--hud',
  'zones-and-clearance--waypoint',
  'items-and-rarities--bag',
  'augmentations--skills',
];
const text = z.string().trim().min(1);
const metadata = z.object({
  id: text,
  title: text,
  category: text,
  order: z.number().int().nonnegative(),
  summary: text,
});
const stale = /\b(?:class(?:es)?|greenroom-04|tape\s*(?:&|and)\s*bolts|redactions)\b/i;
const maxBytes = 80000;

export async function checkWiki(root: string): Promise<string[]> {
  const errors: string[] = [];
  if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) return ['Missing wiki directory'];
  const pages = new Map<string, string>();
  const media = new Set<string>();
  const used = new Set<string>();
  const orders = new Map<number, string>();
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.name === 'media' && entry.isDirectory()) {
      for (const asset of readdirSync(join(root, 'media'), { withFileTypes: true })) {
        const name = `media/${asset.name}`;
        const path = join(root, name);
        if (!asset.isFile() || !asset.name.endsWith('.webp')) {
          errors.push(`${name} must be a WebP file`);
          continue;
        }
        media.add(name);
        if (statSync(path).size > maxBytes) {
          errors.push(`${name} exceeds ${maxBytes} bytes`);
          continue;
        }
        try {
          const image = sharp(path, { failOn: 'warning' });
          if ((await image.metadata()).format !== 'webp') throw new Error('format');
          await image.stats();
        } catch {
          errors.push(`${name} invalid WebP`);
        }
      }
      continue;
    }
    const file = entry.name;
    if (!entry.isFile() || !/^[-a-z0-9]+\.md$/.test(file)) {
      errors.push(`Unexpected wiki entry ${file}`);
      continue;
    }
    const source = readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
    if (stale.test(source) || externalTitle.test(source)) errors.push(`${file} forbidden terminology`);
    if (/<\/?[a-z!]|https?:\/\//i.test(source)) errors.push(`${file} HTML or external URL`);
    const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
    if (!match?.[1]) {
      errors.push(`${file} missing frontmatter`);
      continue;
    }
    const body = source.slice(match[0].length).trim();
    pages.set(file, body);
    try {
      const data = metadata.parse(parse(match[1], { maxAliasCount: 0 }));
      if (
        `${data.id}.md` !== file ||
        !body.startsWith(`# ${data.title}\n`) ||
        !body.slice(data.title.length + 2).trim()
      )
        errors.push(`${file} id, heading or body mismatch`);
      const previous = orders.get(data.order);
      if (previous) errors.push(`${file} duplicate order with ${previous}`);
      orders.set(data.order, file);
    } catch (e) {
      errors.push(`${file} invalid frontmatter ${String(e)}`);
    }
  }
  for (const id of required) if (!pages.has(`${id}.md`)) errors.push(`Missing ${id}.md`);
  const indexed = new Set<string>();
  for (const [file, body] of pages) {
    // Only inline links are supported. Flag leftover brackets instead of ignoring malformed links.
    const unlinked = body.replace(
      /(!?)\[([^[\]\n]+)\]\(([^()\n]*)\)/g,
      (_, image: string, label: string, href: string) => {
        const target = href.replace(/^\.\//, '');
        const bad = () => errors.push(`${file} invalid link ${href}`);
        if (image) {
          if (!label.trim() || !media.has(target)) bad();
          else used.add(target);
        } else {
          const [page, fragment, ...extra] = target.split('#');
          const dest = page || file;
          const content = pages.get(dest);
          if (!target || !content || extra.length || fragment === '') bad();
          else {
            if (file === 'index.md') indexed.add(dest);
            if (
              fragment &&
              !Array.from(content.matchAll(/^#{1,6} (.+)$/gm), (m) =>
                m[1]
                  ?.toLowerCase()
                  .replace(/[^\w -]/g, '')
                  .replaceAll(' ', '-'),
              ).includes(fragment)
            )
              bad();
          }
        }
        return '';
      },
    );
    if (/[[\]]/.test(unlinked)) errors.push(`${file} unsupported or incomplete link`);
  }
  for (const name of pages.keys())
    if (name !== 'index.md' && !indexed.has(name)) errors.push(`${name} missing from index`);
  for (const name of requiredShots)
    if (!used.has(`media/${name}.webp`)) errors.push(`Missing illustration ${name}`);
  for (const name of media) if (!used.has(name)) errors.push(`${name} unused`);
  return errors;
}

if (import.meta.main) {
  const errors = await checkWiki(resolve('docs/wiki'));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Wiki metadata, links, media and terminology passed.');
}
