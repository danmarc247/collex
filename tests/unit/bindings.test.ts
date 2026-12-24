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

test('Defaults: a new save binds the panel actions and gives the inventory a second key', () => {
  const keys = parseBindings(undefined);
  expect([keys.inventory, keys.skills, keys.map, keys.atlas]).toEqual([
    ['KeyI', 'KeyC'],
    ['KeyK'],
    ['KeyM'],
    ['KeyN'],
  ]);
  const pads = parsePadBindings(undefined);
  expect([pads.dodge, pads.skills, pads.map, pads.atlas]).toEqual([[1, 4], [11], [12], [13]]);
});

/** A layout as it was stored before the panel actions existed: every row of that time. */
const olderKeys = (changed: Record<string, string[]> = {}) => {
  const { skills, map, atlas, ...rows } = mergeBindings();
  return { ...rows, inventory: ['KeyI'], ...changed };
};
const olderPad = (changed: Record<string, number[]> = {}) => {
  const { skills, map, atlas, ...rows } = DEFAULT_PAD_BINDINGS;
  return { ...rows, ...changed };
};

test('Older layout uses a panel key: both stay as they are, skills has no key and map has no pad button', () => {
  const keys = parseBindings(olderKeys({ attack: ['Mouse0', 'KeyK'] }));
  expect(keys.attack).toEqual(['Mouse0', 'KeyK']);
  expect(keys.skills).toEqual([]);
  expect([keys.map, keys.atlas]).toEqual([['KeyM'], ['KeyN']]);
  const stored = olderPad({ dodge: [12] });
  const pads = parsePadBindings(stored);
  expect(pads).toEqual({ ...stored, skills: [11], map: [], atlas: [13] });
});

test('an older layout keeps every key and the inventory gets C only when it is free', () => {
  expect(parseBindings(olderKeys()).inventory).toEqual(['KeyI', 'KeyC']);
  expect(parseBindings(olderKeys({ inventory: ['KeyU'] })).inventory).toEqual(['KeyU', 'KeyC']);
  const { standGround, ...oldest } = olderKeys({ inventory: ['KeyI', 'Tab'] });
  expect(parseBindings(oldest).inventory).toEqual(['KeyI', 'KeyC']);
  expect(parseBindings(olderKeys({ camRight: ['KeyC'] }))).toMatchObject({
    camRight: ['KeyC'],
    inventory: ['KeyI'],
  });
  const three = ['KeyI', 'KeyU', 'KeyO'];
  expect(parseBindings(olderKeys({ inventory: three })).inventory).toEqual(three);
  const chosen = olderKeys({ stim: ['KeyM'], interact: ['KeyN'], inventory: ['KeyK'] });
  expect(parseBindings(chosen)).toEqual({
    ...chosen,
    inventory: ['KeyK', 'KeyC'],
    skills: [],
    map: [],
    atlas: [],
  });
});

test('an older pad layout with moved buttons is not displaced by the new rows', () => {
  const stored = olderPad({ interact: [8, 13], inventory: [2], camLeft: [11], camRight: [12] });
  expect(parsePadBindings(stored)).toEqual({ ...stored, skills: [], map: [], atlas: [] });
});

test('a current layout is kept as stored, an empty panel row and a removed C included', () => {
  const keys = { ...mergeBindings(), attack: ['Mouse0', 'KeyK'], skills: [], inventory: ['KeyI'] };
  expect(parseBindings(JSON.parse(JSON.stringify(keys)))).toEqual(keys);
  const pads = { ...DEFAULT_PAD_BINDINGS, map: [2], interact: [12], atlas: [] };
  expect(parsePadBindings(JSON.parse(JSON.stringify(pads)))).toEqual(pads);
});

test('only the panel actions that are not the inventory may be left without an input', () => {
  const keys = parseBindings({ ...mergeBindings(), inventory: [], map: [], stim: [], atlas: ['NotAKey'] });
  expect(keys).toMatchObject({ inventory: ['KeyI', 'KeyC'], map: [], stim: ['KeyQ'], atlas: ['KeyN'] });
  const pads = parsePadBindings({ ...DEFAULT_PAD_BINDINGS, inventory: [], map: [], stim: [] });
  expect(pads).toMatchObject({ inventory: [8], map: [], stim: [3, 5] });
});

test('partial overrides give a panel action its default only while no other action holds it', () => {
  expect(mergeBindings({ attack: ['KeyK'] }).skills).toEqual([]);
  expect(mergeBindings({ interact: ['KeyM'] }).map).toEqual([]);
  expect(mergeBindings({ camRight: ['KeyC'] }).inventory).toEqual(['KeyI']);
  expect(mergeBindings({ map: ['KeyH'] }).map).toEqual(['KeyH']);
  expect(mergeBindings({ map: [] }).map).toEqual([]);
});
