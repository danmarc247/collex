/**
 * Every light that swings with time stays at three flashes a second or fewer (spec photosensitive-safety).
 * The first test reads the source: each `sin`, `cos` or `floor` of a time in the view and the engine.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

/** A wave of three swings a second, in radians a second. */
const MAX_WAVE = 6 * Math.PI;
/** Light that jumps to a new level: two jumps make one flash. */
const MAX_STEPS = 6;

/** Faster ones that are no light, or stay below the 10 % that count as a flash. */
const ALLOWED: Readonly<Record<string, string>> = {
  'engine/materials/terminalScreen.ts 37': 'shifts the picture sideways, only with Entropy',
  'engine/orbitalGlitchVariants.ts 37': 'shape of the travel glitch, replaced by a fade with Reduce flashing',
  'engine/orbitalGlitchVariants.ts 61': 'same',
  'engine/orbitalGlitchVariants.ts 49': 'same: vertical jitter',
  'engine/orbitalGlitchVariants.ts 23': 'same: gate',
  'game/view/fx/drops.ts 31': 'height of the thin beam over the rarest loot, 10 % at its faded tip',
  'game/view/fx/sprites.ts 40': 'shape of a lightning bolt that lives for a moment',
  'game/view/recording/score.ts 21': 'shakes the shoulders of the recorded figure, no light',
  'game/view/level/floorHazardView.ts 40': 'size of a steam jet, 8 %',
  'game/view/level/hubLandmarks/outpost1/lightboxes.ts 60': 'turns seconds into ticks for flickerLevel',
};

const TIME = String.raw`(?:\w+\.)*(?:\w*[tT]ime|t|now|elapsed\w*|age)(?:\.value)?`;
const NUMBER = String.raw`(?:\d+(?:\.\d+)?|Math\.PI|TAU)`;
const FACTORS = String.raw`${NUMBER}(?:\s*\*\s*${NUMBER})*`;
const RATES = [
  new RegExp(String.raw`(?<![\w.])${TIME}\s*\*\s*(${FACTORS})`, 'g'),
  new RegExp(String.raw`(${FACTORS})\s*\*\s*${TIME}(?![\w.(])`, 'g'),
  new RegExp(String.raw`(?<![\w.])${TIME}\s*\.mul\(\s*(${FACTORS})\s*\)`, 'g'),
];

const product = (factors: string): number =>
  factors
    .split('*')
    .map((f) => f.trim())
    .reduce((n, f) => n * (f === 'Math.PI' ? Math.PI : f === 'TAU' ? 2 * Math.PI : Number(f)), 1);

/** The text between the bracket at `open` and its partner. */
function inside(source: string, open: number): string {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')' && --depth === 0) return source.slice(open + 1, i);
  }
  return '';
}

/** Rates above the limit in one source text. */
function tooFast(source: string): number[] {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const found = new Set<number>();
  for (const call of code.matchAll(/\b(sin|cos|floor)\(/g)) {
    const argument = inside(code, call.index + call[0].length - 1);
    for (const pattern of RATES)
      for (const match of argument.matchAll(pattern)) {
        const rate = product(match[1] as string);
        if (rate > (call[1] === 'floor' ? MAX_STEPS : MAX_WAVE)) found.add(rate);
      }
  }
  return [...found];
}

const sources = ['engine', 'game/view'].flatMap((dir) =>
  readdirSync(join('src', dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.startsWith('audio/'))
    .map((f) => `${dir}/${f}`),
);

describe('periodic light', () => {
  test('the reader sees waves and steps in both ways of writing', () => {
    expect(tooFast('Math.sin(frame.time * 40 + v.x)')).toEqual([40]);
    expect(tooFast('sin(\n  uTime\n .mul(21.7)).mul(0.05)')).toEqual([21.7]);
    expect(tooFast('hash11(floor(t.mul(20)).add(seed))')).toEqual([20]);
    expect(tooFast('Math.sin(t * Math.PI * 8)')[0]).toBeCloseTo(25.13, 2);
    expect(tooFast('Math.sin(time * 15) + Math.floor(t * 5) + sin(uv.x.mul(64))')).toEqual([]);
  });

  test('no light in the view or the engine swings more than three times a second', () => {
    const found = sources.flatMap((f) =>
      tooFast(readFileSync(join('src', f), 'utf8')).map((rate) => `${f} ${rate}`),
    );
    expect(found.filter((f) => !(f in ALLOWED))).toEqual([]);
    // An entry whose wave is gone has to go as well.
    expect(Object.keys(ALLOWED).filter((f) => !found.includes(f))).toEqual([]);
  });
});
