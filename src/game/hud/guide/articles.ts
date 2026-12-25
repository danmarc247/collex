/**
 * Markdown-backed Field Guide articles and safe DOM renderer.
 * Dynamically imported only when the Field Guide opens so raw Markdown and WebP media stay out of the boot chunk.
 */
import augmentationsRaw from '../../../../docs/wiki/augmentations.md?raw';
import chassisProfilesRaw from '../../../../docs/wiki/chassis-profiles.md?raw';
import combatRaw from '../../../../docs/wiki/combat.md?raw';
import controlsAndUiRaw from '../../../../docs/wiki/controls-and-ui.md?raw';
import enemyAffixesRaw from '../../../../docs/wiki/enemy-affixes-and-scaling.md?raw';
import itemsAndRaritiesRaw from '../../../../docs/wiki/items-and-rarities.md?raw';
import augmentationsImg from '../../../../docs/wiki/media/augmentations--skills.webp';
import combatImg from '../../../../docs/wiki/media/combat--hud.webp';
import itemsImg from '../../../../docs/wiki/media/items-and-rarities--bag.webp';
import zonesImg from '../../../../docs/wiki/media/zones-and-clearance--waypoint.webp';
import outpostServicesRaw from '../../../../docs/wiki/outpost-services.md?raw';
import zonesAndClearanceRaw from '../../../../docs/wiki/zones-and-clearance.md?raw';
import { GUIDE_ARTICLE_IDS, type GuideArticleId } from '../../../sim/systems';
import { h } from '../dom';

export type GuideCategory = 'Navigation' | 'Survival' | 'Builds' | 'Equipment';

export const GUIDE_CATEGORIES: readonly GuideCategory[] = [
  'Navigation',
  'Survival',
  'Builds',
  'Equipment',
] as const;

export interface GuideArticle {
  readonly id: GuideArticleId;
  readonly title: string;
  readonly category: GuideCategory;
  readonly order: number;
  readonly summary: string;
  readonly body: string;
}

const GUIDE_MEDIA: Readonly<Record<string, string>> = {
  'media/augmentations--skills.webp': augmentationsImg,
  'media/combat--hud.webp': combatImg,
  'media/items-and-rarities--bag.webp': itemsImg,
  'media/zones-and-clearance--waypoint.webp': zonesImg,
};

const VALID_ARTICLE_IDS: ReadonlySet<string> = new Set(GUIDE_ARTICLE_IDS);
const VALID_CATEGORIES: ReadonlySet<string> = new Set(GUIDE_CATEGORIES);

function parseFrontmatter(raw: string, fallbackId: GuideArticleId): GuideArticle {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized);
  const meta: Record<string, string> = {};
  const body = match ? (match[2] ?? '').trim() : normalized.trim();
  if (match) {
    for (const line of (match[1] ?? '').split('\n')) {
      const colon = line.indexOf(':');
      if (colon <= 0) continue;
      const key = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (key) meta[key] = value;
    }
  }
  const id = VALID_ARTICLE_IDS.has(meta.id ?? '') ? (meta.id as GuideArticleId) : fallbackId;
  const category = VALID_CATEGORIES.has(meta.category ?? '')
    ? (meta.category as GuideCategory)
    : 'Navigation';
  const order = Number.parseInt(meta.order ?? '99', 10);
  return {
    id,
    title: meta.title || id,
    category,
    order: Number.isFinite(order) ? order : 99,
    summary: meta.summary || '',
    body,
  };
}

const RAW_ENTRIES: readonly (readonly [GuideArticleId, string])[] = [
  ['controls-and-ui', controlsAndUiRaw],
  ['combat', combatRaw],
  ['items-and-rarities', itemsAndRaritiesRaw],
  ['outpost-services', outpostServicesRaw],
  ['zones-and-clearance', zonesAndClearanceRaw],
  ['augmentations', augmentationsRaw],
  ['chassis-profiles', chassisProfilesRaw],
  ['enemy-affixes-and-scaling', enemyAffixesRaw],
];

export const GUIDE_ARTICLES: readonly GuideArticle[] = RAW_ENTRIES.map(([id, raw]) =>
  parseFrontmatter(raw, id),
).sort((a, b) => a.order - b.order);

export const GUIDE_ARTICLE_BY_ID: Readonly<Record<GuideArticleId, GuideArticle>> = Object.fromEntries(
  GUIDE_ARTICLES.map((article) => [article.id, article]),
) as Record<GuideArticleId, GuideArticle>;

type InlineNode = HTMLElement | string;

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function parseInternalHref(href: string): { targetId: GuideArticleId; anchor?: string } | null {
  const [rawPath = '', anchor] = href.trim().split('#', 2);
  const clean = rawPath.replace(/^\.\//, '').replace(/\.md$/, '');
  if (!VALID_ARTICLE_IDS.has(clean)) return null;
  return { targetId: clean as GuideArticleId, anchor: anchor || undefined };
}

function renderInline(
  text: string,
  onInternalLink: (targetId: GuideArticleId, anchor?: string) => void,
): InlineNode[] {
  const nodes: InlineNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > cursor) nodes.push(text.slice(cursor, start));
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(h('strong', { text: token.slice(2, -2) }));
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(h('code', { class: 'guide-code', text: token.slice(1, -1) }));
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1] ?? '';
        const href = linkMatch[2] ?? '';
        const internal = parseInternalHref(href);
        if (internal) {
          const btn = h('button', {
            type: 'button',
            class: 'guide-link',
            'data-guide-target': internal.targetId,
            text: label,
          });
          btn.addEventListener('click', () => onInternalLink(internal.targetId, internal.anchor));
          nodes.push(btn);
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    }
    cursor = start + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(trimmed);
}

/** Safe Markdown DOM builder (no innerHTML). Supports headings, paragraphs, lists, tables, WebP figures and internal links. */
export function renderMarkdown(
  body: string,
  onInternalLink: (targetId: GuideArticleId, anchor?: string) => void,
): HTMLElement[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: HTMLElement[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i] ?? '';
    const trimmed = raw.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Skip standalone "[Back to the field guide](index.md)" footer links; the TOC rail is always visible.
    if (/^\[[^\]]+\]\(index\.md\)$/i.test(trimmed)) {
      i++;
      continue;
    }

    // Image: ![alt](media/foo.webp)
    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch) {
      const alt = imgMatch[1] ?? '';
      const srcKey = imgMatch[2] ?? '';
      const resolvedSrc = GUIDE_MEDIA[srcKey.trim()];
      if (resolvedSrc) {
        const img = h('img', {
          class: 'guide-img',
          src: resolvedSrc,
          alt,
          loading: 'lazy',
        });
        const caption = alt ? h('figcaption', { class: 'guide-caption', text: alt }) : null;
        blocks.push(h('figure', { class: 'guide-figure' }, img, caption));
      }
      i++;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = (headingMatch[1] ?? '#').length;
      const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
      const headingText = (headingMatch[2] ?? '').trim();
      const slug = headingText
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      blocks.push(
        h(
          tag,
          { class: `guide-h${level}`, 'data-guide-anchor': slug || undefined },
          ...renderInline(headingText, onInternalLink),
        ),
      );
      i++;
      continue;
    }

    // Pipe table
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
      const headers = splitTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(splitTableCells(lines[i] ?? ''));
        i++;
      }
      const thead = h(
        'thead',
        {},
        h('tr', {}, ...headers.map((cell) => h('th', {}, ...renderInline(cell, onInternalLink)))),
      );
      const tbody = h(
        'tbody',
        {},
        ...rows.map((row) =>
          h('tr', {}, ...row.map((cell) => h('td', {}, ...renderInline(cell, onInternalLink)))),
        ),
      );
      blocks.push(h('table', { class: 'guide-table' }, thead, tbody));
      continue;
    }

    // Unordered list (- item)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: HTMLElement[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? '').trim())) {
        const content = (lines[i] ?? '').trim().replace(/^[-*]\s+/, '');
        items.push(h('li', {}, ...renderInline(content, onInternalLink)));
        i++;
      }
      blocks.push(h('ul', { class: 'guide-list' }, ...items));
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: HTMLElement[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? '').trim())) {
        const content = (lines[i] ?? '').trim().replace(/^\d+\.\s+/, '');
        items.push(h('li', {}, ...renderInline(content, onInternalLink)));
        i++;
      }
      blocks.push(h('ol', { class: 'guide-list guide-list-ordered' }, ...items));
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = (lines[i] ?? '').trim();
      if (
        !next ||
        /^(#{1,3})\s+/.test(next) ||
        /^!\[/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        next.startsWith('|') ||
        /^\[[^\]]+\]\(index\.md\)$/i.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    blocks.push(h('p', { class: 'guide-p' }, ...renderInline(paraLines.join(' '), onInternalLink)));
  }

  return blocks;
}
