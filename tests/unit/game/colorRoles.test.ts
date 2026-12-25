/** Interface colours come from the roles of the skins (spec ui-color-roles). */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { tierVar } from '../../../src/game/hud/rarity';
import { TIER_COLORS, type Tier } from '../../../src/sim/items';

const HUD = 'src/game/hud/';
const TIERS = [1, 2, 3, 4, 5, 6] as const satisfies readonly Tier[];

/** Fixed colours are fine here: canvas palettes, the debug menu, and what shows before a skin loads. */
const FIXED = [
  /^debug\//,
  /^minimap(\/|\.ts)/,
  /^(introLoader|orbitalTransitionOverlay|icons)\.ts$/,
  /^(flashNotice|saveNotice|itemIcons|skinTokens)\.css$/,
];
const FILES = readdirSync(HUD, { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => /\.(css|ts)$/.test(name) && !FIXED.some((rule) => rule.test(name)));

/** Colours written directly. The fallback inside var() does not count, the role wins over it. */
function directColors(source: string): string[] {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/var\(--[\w-]+,\s*(?:#[\da-f]+|rgba?\([^)]*\))\s*\)/gi, 'role');
  return code.match(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b(?![\w-])|rgba?\([\d.]+[^)]*\)/gi) ?? [];
}

const css = readFileSync(`${HUD}skinTokens.css`, 'utf8');
function skin(id: string): Map<string, string> {
  const block = css.slice(css.indexOf(`[data-ui-skin="${id}"] {`)).match(/\{([\s\S]*?)\n\}/)?.[1] ?? '';
  return new Map(
    [...block.matchAll(/(--ui-[\w-]+):\s*(#[\da-f]{6}|rgba\([^)]*\));/gi)].map(
      (m) => [m[1], m[2]] as [string, string],
    ),
  );
}
const noir = skin('industrial-noir');
const high = skin('high-contrast-telemetry');

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('direct colours', () => {
  test('the check names a direct colour and accepts a role', () => {
    expect(directColors('.a { color: #18e0d0; }')).toEqual(['#18e0d0']);
    expect(directColors("{ background: 'rgba(0, 0, 0, 0.9)' }")).toHaveLength(1);
    expect(directColors('.a { color: var(--ui-ink, #f5f5f7); }')).toEqual([]);
  });

  test('interface styles take their colours from the roles', () => {
    expect(FILES.length).toBeGreaterThan(100);
    const found = FILES.flatMap((file) =>
      directColors(readFileSync(HUD + file, 'utf8')).map((color) => `${file}: ${color}`),
    );
    expect(found, 'use a --ui-* role from skinTokens.css').toEqual([]);
  });

  test('every role in use exists', () => {
    const sizes = readFileSync(`${HUD}styles/size.css`, 'utf8');
    const known = new Set([...(css + sizes).matchAll(/(--ui-[\w-]+):/g)].map((m) => m[1]));
    const used = FILES.flatMap((file) => [
      ...readFileSync(HUD + file, 'utf8').matchAll(/var\((--(?:ui|skin)-[\w-]+)/g),
    ]).map((m) => m[1]);
    expect([...new Set(used)].filter((role) => !known.has(role))).toEqual([]);
  });
});

describe('skins', () => {
  test('both skins define every colour role', () => {
    expect(noir.size).toBeGreaterThan(35);
    expect([...high.keys()].sort()).toEqual([...noir.keys()].sort());
  });

  test('bag and world show a tier in the same colour', () => {
    for (const tier of TIERS) {
      const role = tierVar(tier).slice(4, -1);
      expect(noir.get(role), role).toBe(`#${TIER_COLORS[tier].toString(16).padStart(6, '0')}`);
    }
  });

  test.each([
    ['industrial-noir', noir],
    ['high-contrast-telemetry', high],
  ])('%s: six different tiers, and Legendary is not the warning colour', (_, roles) => {
    const tiers = TIERS.map((tier) => roles.get(tierVar(tier).slice(4, -1)));
    expect(new Set(tiers).size).toBe(6);
    expect(tiers[4]).not.toBe(roles.get('--ui-accent-warn'));
  });

  test.each([
    ['industrial-noir', noir, 4.5],
    ['high-contrast-telemetry', high, 7],
  ] as const)('%s: text roles reach their contrast', (_, roles, minimum) => {
    const text = [...roles].filter(
      ([role]) =>
        /^--ui-(ink|accent|rarity|status|danger-soft|\w+-ink)/.test(role) && !role.endsWith('-line'),
    );
    expect(text.length).toBeGreaterThan(20);
    const weak = ['--ui-surface-base', '--ui-surface-raised'].flatMap((surface) =>
      text
        .map(([role, color]) => [role, surface, contrast(color, roles.get(surface) ?? '')] as const)
        .filter(([, , ratio]) => ratio < minimum)
        .map(([role, on, ratio]) => `${role} on ${on}: ${ratio.toFixed(2)}`),
    );
    expect(weak).toEqual([]);
  });
});

test('black text on a red bar is readable in High-Contrast', () => {
  expect(contrast(high.get('--ui-danger-fill') ?? '', '#000000')).toBeGreaterThanOrEqual(7);
});

describe('signature', () => {
  test.each([
    'src/game/hud/menus/title.ts',
    'src/game/overlays/introLoader.ts',
    'src/game/overlays/zonePreloadOverlay.ts',
    'src/game/overlays/flashNotice.css',
    'src/game/hud/styles/base.css',
  ])('%s keeps the Bodoni Moda serif', (file) => {
    expect(readFileSync(file, 'utf8')).toContain('"Bodoni Moda"');
  });

  test('no skin replaces the serif', () => {
    expect(css).not.toContain('--font-serif');
  });

  test('the loader glitch keeps its crimson and cyan split', () => {
    const loader = readFileSync('src/game/overlays/introLoader.ts', 'utf8');
    expect(loader).toContain('rgba(255, 36, 66,');
    expect(loader).toContain('rgba(24, 224, 208,');
  });
});
