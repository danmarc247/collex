/** The effect text of a gem promises what the simulation does with it. Bead: Collex-5pvt. */
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { GEMS } from '../../../src/sim/items/bases';
import { describeItem } from '../../../src/sim/items/describe';
import { EFFECT_TEXT } from '../../../src/sim/items/flavor';
import { generateItem, makeGem } from '../../../src/sim/items/generate';
import { itemEffects } from '../../../src/sim/items/stats';
import { ITEM_SLOTS } from '../../../src/sim/items/types';
import { SHEARING } from '../../../src/sim/tuning';

const bag = () => ({
  items: [],
  equipped: Object.fromEntries(ITEM_SLOTS.map((s) => [s, null])) as never,
  stims: 0,
  currencies: { scrip: 0, tape: 0, redactions: 0 },
  nextId: 1,
});

describe('gem effect texts', () => {
  test('every socketed gem shows exactly the effects that count for the character', () => {
    const rng = createRng(5);
    const inv = bag();
    for (const def of GEMS) {
      const frame = generateItem(rng, inv, { kind: 'chest', tier: 5, level: 10 });
      frame.effects = [];
      const gem = makeGem(rng, inv, def.kind, 10, 3, def.id);
      frame.sockets = { lens: null, cue: null, [def.kind]: gem };
      const applied = itemEffects({ ...(inv.equipped as object), chest: frame } as never);
      expect(applied).toEqual([def.effect]);
      const shown = describeItem(frame).lines.filter((l) => Object.values(EFFECT_TEXT).includes(l));
      expect(shown).toEqual([EFFECT_TEXT[def.effect]]);
    }
  });

  test('Chromatic Shearing promises its hits and share, for melee strikes only', () => {
    expect(SHEARING.hits).toBe(3);
    expect(EFFECT_TEXT.chromatic_shearing).toContain('melee strike hits three times');
    expect(EFFECT_TEXT.chromatic_shearing).toContain(`${SHEARING.share * 100} %`);
  });
});
