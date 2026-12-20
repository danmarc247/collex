import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');

const HUD_CSS_FILES = [
  'src/game/hud/hud.css',
  'src/game/hud/minimap/minimap.css',
  'src/game/hud/character/character.css',
  'src/game/hud/itemIcons.css',
  'src/game/hud/debug/debug.css',
] as const;

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function extractFontSizeValues(css: string): string[] {
  const clean = stripComments(css);
  const values: string[] = [];
  for (const match of clean.matchAll(/font-size\s*:\s*([^;{}]+);/gi)) {
    const val = match[1]?.trim();
    if (val) values.push(val);
  }
  return values;
}

describe('HUD CSS typography floor (>= 12px) and grid tokens', () => {
  test('hud.css defines --grid-unit (4px), --grid-gap (8px), and --font-min (12px) on :root and .hud', () => {
    const hudCss = stripComments(readFileSync(resolve(ROOT, 'src/game/hud/hud.css'), 'utf8'));

    const rootMatch = hudCss.match(/:root\s*\{([^}]*)\}/);
    expect(rootMatch).not.toBeNull();
    const rootBlock = rootMatch?.[1] ?? '';
    expect(rootBlock).toMatch(/--grid-unit\s*:\s*4px\s*;/);
    expect(rootBlock).toMatch(/--grid-gap\s*:\s*8px\s*;/);
    expect(rootBlock).toMatch(/--font-min\s*:\s*12px\s*;/);

    const hudMatch = hudCss.match(/\.hud\s*\{([^}]*)\}/);
    expect(hudMatch).not.toBeNull();
    const hudBlock = hudMatch?.[1] ?? '';
    expect(hudBlock).toMatch(/--grid-unit\s*:\s*4px\s*;/);
    expect(hudBlock).toMatch(/--grid-gap\s*:\s*8px\s*;/);
    expect(hudBlock).toMatch(/--font-min\s*:\s*12px\s*;/);
  });

  test.each(HUD_CSS_FILES)('%s has zero font-size declarations below 12px (px, rem, or em)', (relPath) => {
    const css = readFileSync(resolve(ROOT, relPath), 'utf8');
    const declarations = extractFontSizeValues(css);
    expect(declarations.length).toBeGreaterThan(0);

    const violations: string[] = [];

    for (const val of declarations) {
      for (const pxMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)px\b/g)) {
        const px = Number(pxMatch[1]);
        if (px < 12) {
          violations.push(`px < 12 in "font-size: ${val}" (${px}px)`);
        }
      }

      for (const remMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)rem\b/g)) {
        const rem = Number(remMatch[1]);
        if (rem < 0.75) {
          violations.push(`rem < 0.75 in "font-size: ${val}" (${rem}rem)`);
        }
      }

      for (const emMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)em\b/g)) {
        const em = Number(emMatch[1]);
        // .hud base font-size is 14px at textScale=1; 0.86em * 14px = 12.04px >= 12px
        if (em < 0.86) {
          violations.push(`em < 0.86 in "font-size: ${val}" (${em}em)`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
