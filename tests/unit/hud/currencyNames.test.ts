import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { STR } from '../../../src/game/hud/strings';
import { floatText } from '../../../src/game/view/actors/strings';
import { OUTPOST_RECIPE_CATALOG } from '../../../src/sim/economy/outpostServices';
import { CURRENCY_NAMES } from '../../../src/sim/items/currencyNames';
import { ACTIVE_SKILL_CATALOG } from '../../../src/sim/systems/skillCatalog';

/* Collex-j3md: a currency has one name, and every panel, pickup line and text takes it from one table. */

const OLD_NAMES = /tape (&|and) bolts|\bredaction seals?\b|\bredactions\b|\binto tape\b|\btape salvage\b/i;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

describe('currency names', () => {
  test('the HUD and the price tags read the table', () => {
    expect(STR.costs).toEqual(CURRENCY_NAMES);
    expect([STR.hud.scrip, STR.hud.tape, STR.hud.redactions]).toEqual(
      [CURRENCY_NAMES.scrip, CURRENCY_NAMES.tape, CURRENCY_NAMES.redactions].map((n) => n.toUpperCase()),
    );
  });

  test('picking something up says the same name', () => {
    expect(floatText.pickup('scrip', 12, null)).toBe('+12 scrip');
    expect(floatText.pickup('tape', 3, null)).toBe('+3 alloy & bolts');
    expect(floatText.pickup('redaction', 1, null)).toBe('+1 cipher key');
    expect(floatText.pickup('redaction', 2, null)).toBe('+2 cipher keys');
    expect(floatText.pickup('stim', 1, null)).toBe('+1 stim');
  });

  test('skill and recipe texts hold no old name', () => {
    const texts = [
      ...Object.values(ACTIVE_SKILL_CATALOG).flatMap((s) => [s.description, JSON.stringify(s)]),
      ...Object.values(OUTPOST_RECIPE_CATALOG).flatMap((r) => [r.label, r.description]),
    ];
    // Quoted keys such as "redactions": are field names, not text.
    const shown = texts.map((t) => t.replace(/"\w+":/g, ''));
    expect(shown.filter((t) => OLD_NAMES.test(t))).toEqual([]);
  });

  test('no HUD file writes an old name on screen', () => {
    const found = sources('src/game/hud').flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(/(?:text|title|label): (['"`])(.*?)\1/g)]
        .filter((m) => OLD_NAMES.test(m[2] ?? ''))
        .map((m) => `${path}: ${m[2]}`),
    );
    expect(found).toEqual([]);
  });
});
