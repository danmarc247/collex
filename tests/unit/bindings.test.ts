import { expect, test } from 'vitest';
import {
  bindableKey,
  bindingLabel,
  DEFAULT_PAD_BINDINGS,
  editBindings,
  mergeBindings,
  parseBindings,
  parsePadBindings,
} from '../../src/engine/bindings';

test('invalid rows revert individually and the default arrays are never shared', () => {
  const keys = parseBindings({
    stim: ['KeyS', 'KeyS'],
    up: [],
    down: ['NotAKey'],
    left: ['KeyX', 'KeyV', 'KeyB', 'KeyK'],
    pause: ['KeyJ'],
    right: ['Mouse1'],
  });
  expect(keys).toEqual({ ...mergeBindings(), stim: ['KeyS'] });
  keys.dodge.pop();
  expect(parseBindings({}).dodge).toEqual(['Space']);
  expect(parsePadBindings({ interact: [0] })).toMatchObject({ attack: [7], interact: [0] });
});
test('side buttons are bindable but the three movement and attack buttons and Escape are reserved', () => {
  for (const key of ['Escape', 'Mouse0', 'Mouse1', 'Mouse2', 'NotAKey']) expect(bindableKey(key)).toBe(false);
  for (const key of ['Mouse3', 'Mouse4', 'KeyV', 'ShiftRight', 'Space']) expect(bindableKey(key)).toBe(true);
});
test('a reset with two conflicts commits only after both choices, without changing its input', () => {
  const table = { first: ['KeyA', 'KeyB'], second: ['KeyQ'], third: ['KeyV', 'KeyG'] };
  const seen: string[] = [];
  let result: typeof table | undefined;
  editBindings(
    table,
    'first',
    ['KeyQ', 'KeyV'],
    (owner, code, swap, replace) => {
      seen.push(owner + code);
      expect(result).toBeUndefined();
      if (owner === 'second') {
        expect(replace).toBeNull();
        swap?.();
      } else replace?.();
    },
    (next) => {
      result = next;
    },
  );
  expect(seen).toEqual(['secondKeyQ', 'thirdKeyV']);
  expect(result).toEqual({ first: ['KeyQ', 'KeyV'], second: ['KeyA'], third: ['KeyG'] });
  expect(table.second).toEqual(['KeyQ']);
});
test('duplicates cannot displace another binding or commit an empty row', () => {
  const table = { first: ['KeyA'], second: ['KeyQ'] };
  const fail = () => {
    throw new Error('unexpected edit');
  };
  editBindings(table, 'first', ['KeyV', 'KeyV'], fail, fail);
  editBindings(table, 'first', [], fail, fail);
});
test('labels respect keyboard layout and distinguish mouse, pad and modifier inputs', () => {
  expect(bindingLabel('KeyQ', new Map([['KeyQ', 'a']]))).toBe('A');
  expect(['KeyQ', 'Digit2', 'Mouse3', 3, 'ShiftRight'].map((code) => bindingLabel(code))).toEqual([
    'Q',
    '2',
    'Mouse 4',
    'Pad Y',
    'Shift (right)',
  ]);
});
test('a complete pad layout reloads even if an earlier row takes two later defaults', () => {
  const saved = { ...DEFAULT_PAD_BINDINGS, interact: [8, 14], inventory: [2], camLeft: [6] };
  expect(parsePadBindings(saved)).toEqual(saved);
});

test('legacy Shift-only layouts keep both actions bound even with fallback keys occupied', () => {
  const keys = parseBindings({
    dodge: ['ShiftLeft'],
    stim: ['Space', 'KeyR', 'KeyL'],
    interact: ['KeyH', 'KeyY', 'ShiftLeft'],
    up: ['ControlLeft', 'ShiftRight'],
  });
  expect(keys.dodge).toHaveLength(1);
  expect(keys.standGround).toHaveLength(1);
  const codes = Object.values(keys).flat();
  expect(new Set(codes).size).toBe(codes.length);
});
