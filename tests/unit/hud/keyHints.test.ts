import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { mergeBindings } from '../../../src/engine/input';
import { controlsHelpRows } from '../../../src/game/hud/controlsHelp';
import { keyHints, moveKeys } from '../../../src/game/hud/keyHints';

test('a rebound action takes the panel shortcut and removes its key hint', () => {
  const hints = keyHints({ bindings: { interact: ['KeyM'], dodge: ['KeyL'] } });
  expect(hints.of('interact')).toBe('M');
  expect(hints.of('localMap')).toBe('');
  expect(hints.free('KeyL')).toBe('');
  expect(hints.of('worldMap')).toBe('N');
});

test('movement keys read as one word, long names are separated', () => {
  expect(moveKeys(keyHints())).toBe('WASD');
  expect(moveKeys(keyHints({ bindings: { up: ['Numpad8'] } }))).toBe('Numpad8 / A / S / D');
});

test('the pause list names the live key for standing still', () => {
  const stand = (bindings?: Parameters<typeof mergeBindings>[0]) =>
    controlsHelpRows(bindings).find((row) => row.label === 'Stand and attack')?.keys;
  expect(stand()).toBe('Right button alone / Shift+LMB / R+LMB');
  expect(stand({ standGround: ['KeyH'], stim: ['KeyR'] })).toBe('Right button alone / H+LMB / Shift+LMB');
});

/** Forms in which a text can name a key: `[K]`, `Press K`, `IN K`, `Shift+LMB`, `F interact`.
 * The prompts of `hudSync` start with `F` and two spaces; `prompt.ts` puts the live key there. */
const FIXED_KEY =
  /\[[A-Z]\]|\b(?:[Pp]ress|PRESS|BIND IN|Hold) [A-Z]\b|\b(?:Shift|SHIFT|Ctrl)\+|['"`](?:WASD|Space|[A-Z]) [a-z]+['"`]/;

test('the search for fixed keys knows every form', () => {
  for (const text of [
    "'CLOSE [M]'",
    "'Press K'",
    "'BIND IN K'",
    "'RMB or Shift+LMB'",
    "'F interact'",
    "'WASD move'",
  ])
    expect(text).toMatch(FIXED_KEY);
  // biome-ignore lint/suspicious/noTemplateCurlyInString: source text, not a template
  for (const text of ["'CLOSE [ESC]'", '`Press ${key} to go`', "'LMB move / attack'", "'Press on a slot'"])
    expect(text).not.toMatch(FIXED_KEY);
});

test('HUD copy does not name a fixed key', () => {
  const found: string[] = [];
  for (const dir of ['src/game/hud', 'src/game/hudSync']) {
    for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue;
      for (const line of readFileSync(`${dir}/${file}`, 'utf8').split('\n')) {
        if (/^\s*(?:\/?\*|\/\/)/.test(line)) continue;
        const texts = line.match(/(['"`]).*?\1/g) ?? [];
        if (texts.some((text) => FIXED_KEY.test(text))) found.push(`${file}: ${line.trim()}`);
      }
    }
  }
  expect(found).toEqual([]);
});
