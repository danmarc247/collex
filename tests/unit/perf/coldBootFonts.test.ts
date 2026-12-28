import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');

describe('cold-boot asset guards (Collex-sc6h)', () => {
  test('non-latin font subsets in fonts.css do not include U+20 space in unicode-range', () => {
    const css = readFileSync(resolve(ROOT, 'src/game/hud/fonts.css'), 'utf8');
    const blocks = css.split('@font-face').slice(1);
    expect(blocks.length).toBeGreaterThan(10);
    for (const block of blocks) {
      const isNonLatin = /(latin-ext|greek)/.test(block);
      if (!isNonLatin) continue;
      const rangeMatch = /unicode-range:\s*([^;]+);/.exec(block);
      expect(rangeMatch, `missing unicode-range in non-latin block:\n${block}`).not.toBeNull();
      const range = rangeMatch?.[1] ?? '';
      expect(range, `non-latin subset must not claim U+20 space:\n${block}`).not.toMatch(/\bU\+20\b/);
    }
  });
});
