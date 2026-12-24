import { expect, test, vi } from 'vitest';
import { DEFAULT_CHARACTER } from '../../../src/game/hud/character/characterMath';
import { createCharacterUpdates } from '../../../src/game/hud/inventory/characterUpdates';
import { equipmentSig, itemSig } from '../../../src/game/hud/itemview';
import { createRng } from '../../../src/sim/core';
import { generateItem } from '../../../src/sim/items/generate';
import { createAilmentState, summarizeAilments } from '../../../src/sim/systems/ailments';

test('chart inputs and detailed stats invalidate independently, including in-place changes', () => {
  const charts = vi.fn();
  const column = vi.fn();
  const updates = createCharacterUpdates(charts, column);
  const state = {
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    character: { ...DEFAULT_CHARACTER },
    ailments: summarizeAilments(createAilmentState()),
    hp: 100,
    hpMax: 100,
    energyMax: 50,
    friction: 0,
  };
  const tick = () => updates.update(state, null, equipmentSig(state.equipped));
  tick();
  state.ailments.burn.stacks = 2;
  tick();
  expect(column).toHaveBeenCalledTimes(2);
  state.character = { ...state.character, xp: 20 };
  tick();
  expect(column.mock.lastCall?.[1].info.xp).toBe(20);
  expect(charts).toHaveBeenCalledTimes(1);
  state.character.sovereignCatalysts = 'friction';
  tick();
  expect(charts).toHaveBeenCalledTimes(2);
  tick();
  expect(column).toHaveBeenCalledTimes(4);
  updates.reset();
  tick();
  expect(charts).toHaveBeenCalledTimes(3);
  expect(column).toHaveBeenCalledTimes(5);
});

test('sheet keys track same-ID replacements, changed rolls and socket contents', () => {
  const rng = createRng(7);
  const bag = { nextId: 1 };
  const frame = generateItem(rng, bag, { tier: 5, level: 7, kind: 'weapon' });
  const lens = generateItem(rng, bag, { tier: 3, level: 7, kind: 'lens' });
  frame.sockets = { lens, cue: null };
  const key = itemSig(frame);
  expect(itemSig(structuredClone(frame))).toBe(key);
  expect(itemSig({ ...frame, name: 'Other weapon' })).not.toBe(key);
  expect(itemSig({ ...frame, stats: { ...frame.stats, damage: 999 } })).not.toBe(key);
  lens.calibration++;
  expect(itemSig(frame)).not.toBe(key);
  const changed = itemSig(frame);
  const roll = frame.affixes[0];
  if (!roll) throw new Error('Expected a rolled affix');
  roll.value++;
  expect(itemSig(frame)).not.toBe(changed);
});
