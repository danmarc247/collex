/** Spec signature-tradeoffs: the comparison names what a relic gives, takes and displaces. */
import { describe, expect, test } from 'vitest';
import { compareItem } from '../../../src/game/hud/inventory/comparison';
import type { HudState } from '../../../src/game/hud/state';
import { createRng } from '../../../src/sim/core';
import { BASE_BY_ID, generateItem, type Item, type ItemSlot, payAffixes } from '../../../src/sim/items';
import { EFFECT_TEXT } from '../../../src/sim/items/flavor';
import { affixPair } from '../../../src/sim/items/rarityRoles';
import { EFFECT_COST, relicSwap } from '../../../src/sim/items/relicTradeoffs';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { EffectId } from '../../../src/sim/items/types';
import { TRADEOFF_RULES as RULES } from '../../../src/sim/systems/relics/tradeoffs/tuning.data';

const FOUR = [
  'dead_channel',
  'borrowed_skin',
  'negative_space',
  'fault_memory',
] as const satisfies readonly EffectId[];
const EMPTY = { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null };

const defOf = (effect: EffectId) => {
  const relic = SIGNATURE_RELICS.find((r) => r.effect === effect);
  if (!relic) throw Error(effect);
  return relic;
};
const kindOf = (base: string) => BASE_BY_ID.get(base)?.kind as ItemSlot;

/** The relic as its boss drops it. */
function made(effect: EffectId, seed = 5): Item {
  const relic = defOf(effect);
  const item = generateItem(
    createRng(seed),
    { nextId: 1 },
    { kind: kindOf(relic.base), tier: 4, level: 24, relic },
  );
  payAffixes(item, relic);
  return item;
}

/** An item of the same slot at calibration 5 with another effect. */
function peerOf(effect: EffectId): Item {
  const kind = kindOf(defOf(effect).base);
  const other = SIGNATURE_RELICS.find((r) => r.effect !== effect && kindOf(r.base) === kind);
  if (!other) throw Error(kind);
  const item = generateItem(createRng(6), { nextId: 9 }, { kind, tier: 4, level: 24, relic: other });
  item.calibration = 5;
  return item;
}

// Scenario: Comparing a conversion against a calibrated weapon
test.each(FOUR)('%s against a calibrated peer: gain, cost and the displaced effect', (effect) => {
  const item = made(effect);
  const peer = peerOf(effect);
  const s = {
    equipped: { ...EMPTY, [peer.kind]: peer },
    character: { level: 24, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true },
  } as unknown as Pick<HudState, 'equipped' | 'character'>;
  const c = compareItem(s, item);
  expect(c?.relics).toEqual({ gained: [EFFECT_TEXT[effect]], costs: [EFFECT_COST[effect]] });
  expect(c?.lost).toContain(EFFECT_TEXT[peer.effects[0] as EffectId]);
  // The other way round, the relic is what is lost and its cost is gone.
  const back = compareItem({ ...s, equipped: { ...EMPTY, [item.kind]: item } } as typeof s, peer);
  expect(back?.lost).toContain(EFFECT_TEXT[effect]);
  expect(back?.relics.costs).toEqual([]);
});

test('an effect that another worn item supplies is no gain and no new cost', () => {
  const head = made('dead_channel');
  const chest = { ...made('borrowed_skin'), effects: ['dead_channel' as const] };
  expect(relicSwap({ ...EMPTY, head }, { ...EMPTY, head, chest })).toEqual({ gained: [], costs: [] });
});

test('the texts carry the numbers of the rules', () => {
  const text = (id: EffectId) => `${EFFECT_TEXT[id]} ${EFFECT_COST[id]}`;
  expect(text('dead_channel')).toContain(`${RULES.channel.share * 100} %`);
  expect(EFFECT_COST.dead_channel).toContain(`${Math.round((1 - RULES.channel.share) * 100)} %`);
  expect(text('borrowed_skin')).toContain(`${RULES.skin.reach} m`);
  for (const part of [`${RULES.space.radius} m`, `${RULES.space.pull} m`, `${RULES.space.energy} energy`])
    expect(text('negative_space')).toContain(part);
  expect(text('fault_memory')).toContain(`${RULES.memory.delaySteps / 60} s`);
});

describe('affix slots as a price', () => {
  // Scenario: Two affixes
  test.each(['borrowed_skin', 'fault_memory'] as const)('%s drops with exactly two, its pair first', (id) => {
    expect(EFFECT_COST[id]).toContain(`${defOf(id).affixes} affixes`);
    for (let seed = 1; seed <= 60; seed++) {
      const relic = defOf(id);
      const o = { kind: kindOf(relic.base), tier: 4, level: 24, relic } as const;
      const whole = generateItem(createRng(seed), { nextId: 1 }, o);
      const paid = made(id, seed);
      expect(paid.affixes).toHaveLength(2);
      expect(affixPair(paid)?.name).toBe(affixPair(whole)?.name);
      expect(paid.value).toBeLessThan(whole.value);
    }
  });

  test('the others keep three or four', () => {
    for (const id of ['dead_channel', 'negative_space'] as const)
      expect(made(id).affixes.length).toBeGreaterThanOrEqual(3);
  });
});
