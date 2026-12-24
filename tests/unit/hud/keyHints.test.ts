import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { keyHints } from '../../../src/game/hud/keyHints';

test('a rebound action takes the panel shortcut and removes its key hint', () => {
  const hints = keyHints({ bindings: { interact: ['KeyM'], dodge: ['KeyL'] } });
  expect(hints.of('interact')).toBe('M');
  expect(hints.of('localMap')).toBe('');
  expect(hints.free('KeyL')).toBe('');
  expect(hints.of('worldMap')).toBe('N');
});

test('HUD copy does not hardcode a bracketed key letter', () => {
  const found: string[] = [];
  for (const dir of ['src/game/hud', 'src/game/hudSync']) {
    for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue;
      for (const line of readFileSync(`${dir}/${file}`, 'utf8').split('\n')) {
        if (!/^\s*(?:\*|\/\/)/.test(line) && /['"`][^'"`]*\[[A-Z]\]/.test(line)) found.push(file);
      }
    }
  }
  expect(found).toEqual([]);
});
