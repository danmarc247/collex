import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { AFFIX_BY_ID, AFFIXES, isConditional } from '../../../src/sim/items/affixes';
import { generateItem, rerollAffix } from '../../../src/sim/items/generate';
import { conditionalStats, DODGE_BUFF_STEPS, isAffixActive, sheet } from '../../../src/sim/items/stats';
import {
  type Affix,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  type WeaponClass,
} from '../../../src/sim/items/types';
import { RIFLE_STILL } from '../../../src/sim/tuning';

function makeEquipped(over: Partial<InventoryState['equipped']> = {}): InventoryState['equipped'] {
  return {
    weapon: null,
    head: null,
    chest: null,
    gloves: null,
    boots: null,
    lanyard: null,
    ...over,
  };
}

function makeItem(slot: ItemSlot, affixes: Affix[], over: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: slot,
    base: slot === 'weapon' ? 'rebar_halberd' : 'utility_coat',
    name: `Test ${slot}`,
    tier: 2,
    level: 1,
    weaponClass: slot === 'weapon' ? 'halberd' : null,
    stats: {},
    affixes,
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 20,
    ...over,
  };
}

describe('conditional affixes', () => {
  test('every conditional affix in AFFIXES declares a condition, and non-conditional affixes do not', () => {
    const conditional = AFFIXES.filter((a) => isConditional(a.id));
    expect(conditional.map((a) => a.id).sort()).toEqual([
      'armor_in_paint',
      'crit_still',
      'crit_vs_staggered',
      'dmg_vs_elites',
      'speed_after_dodge',
    ]);
    for (const def of AFFIXES) {
      if (def.group === 'conditional') {
        expect(def.condition).toBeDefined();
      } else {
        expect(def.condition).toBeUndefined();
      }
    }
  });

  test('sheet without conditions excludes all five conditional affixes while keeping base, non-conditional, and gem stats', () => {
    const equipped = makeEquipped({
      weapon: makeItem(
        'weapon',
        [
          { id: 'flat_damage', stat: 'damage', value: 4, paradox: false },
          { id: 'crit_vs_staggered', stat: 'critPct', value: 18, paradox: false },
          { id: 'dmg_vs_elites', stat: 'damagePct', value: 12, paradox: false },
          { id: 'crit_still', stat: 'stillCritPct', value: 22, paradox: false },
        ],
        { weaponClass: 'rifle', stats: { damage: 32, stillCritPct: 40 } },
      ),
      chest: makeItem(
        'chest',
        [
          { id: 'armor_in_paint', stat: 'armor', value: 5, paradox: false },
          { id: 'leech', stat: 'leechPct', value: 2, paradox: false },
        ],
        { stats: { armor: 8 } },
      ),
      boots: makeItem('boots', [{ id: 'speed_after_dodge', stat: 'moveSpeedPct', value: 6, paradox: false }]),
    });

    expect(sheet(equipped)).toEqual({
      damage: 36,
      stillCritPct: 40,
      armor: 8,
      leechPct: 2,
    });
    expect(conditionalStats(equipped, {})).toEqual({});
  });

  test('crit_vs_staggered only adds critPct when targetStaggered is true', () => {
    const equipped = makeEquipped({
      weapon: makeItem('weapon', [{ id: 'crit_vs_staggered', stat: 'critPct', value: 18, paradox: false }]),
      head: makeItem('head', [{ id: 'crit_vs_staggered', stat: 'critPct', value: 12, paradox: false }]),
    });

    expect(isAffixActive('crit_vs_staggered')).toBe(false);
    expect(isAffixActive('crit_vs_staggered', { targetStaggered: false })).toBe(false);
    expect(isAffixActive('crit_vs_staggered', { targetStaggered: true })).toBe(true);

    expect(sheet(equipped).critPct).toBeUndefined();
    expect(sheet(equipped, { targetStaggered: false }).critPct).toBeUndefined();
    expect(sheet(equipped, { targetStaggered: true }).critPct).toBe(30);
    expect(conditionalStats(equipped, { targetStaggered: true })).toEqual({ critPct: 30 });
  });

  test('dmg_vs_elites only adds damagePct when targetElite is true', () => {
    const equipped = makeEquipped({
      weapon: makeItem(
        'weapon',
        [
          { id: 'pct_damage', stat: 'damagePct', value: 10, paradox: false },
          { id: 'dmg_vs_elites', stat: 'damagePct', value: 12, paradox: false },
        ],
        { stats: { damage: 24 } },
      ),
    });

    expect(isAffixActive('dmg_vs_elites', { targetElite: false })).toBe(false);
    expect(isAffixActive('dmg_vs_elites', { targetElite: true })).toBe(true);

    expect(sheet(equipped).damagePct).toBe(10);
    expect(sheet(equipped, { targetElite: false }).damagePct).toBe(10);
    expect(sheet(equipped, { targetElite: true }).damagePct).toBe(22);
    expect(conditionalStats(equipped, { targetElite: true })).toEqual({ damagePct: 12 });
  });

  test('crit_still requires a rifle and stillSteps >= RIFLE_STILL.fullSteps (240)', () => {
    const rifleEquipped = makeEquipped({
      weapon: makeItem('weapon', [{ id: 'crit_still', stat: 'stillCritPct', value: 24, paradox: false }], {
        weaponClass: 'rifle',
        stats: { damage: 32, stillCritPct: 40 },
      }),
    });
    const batonEquipped = makeEquipped({
      weapon: makeItem('weapon', [{ id: 'crit_still', stat: 'stillCritPct', value: 24, paradox: false }], {
        weaponClass: 'baton',
        stats: { damage: 9 },
      }),
    });

    expect(isAffixActive('crit_still', { weaponClass: 'rifle', stillSteps: RIFLE_STILL.fullSteps - 1 })).toBe(
      false,
    );
    expect(isAffixActive('crit_still', { weaponClass: 'baton', stillSteps: RIFLE_STILL.fullSteps })).toBe(
      false,
    );
    expect(isAffixActive('crit_still', { weaponClass: 'rifle', stillSteps: RIFLE_STILL.fullSteps })).toBe(
      true,
    );
    expect(isAffixActive('crit_still', { weaponClass: 'rifle', stillSteps: Number.NaN })).toBe(false);

    // Base stillCritPct remains on the sheet; only the conditional affix is gated.
    expect(sheet(rifleEquipped, { stillSteps: 0 }).stillCritPct).toBe(40);
    expect(sheet(rifleEquipped, { stillSteps: RIFLE_STILL.fullSteps - 1 }).stillCritPct).toBe(40);
    expect(sheet(rifleEquipped, { stillSteps: RIFLE_STILL.fullSteps }).stillCritPct).toBe(64);
    expect(sheet(rifleEquipped, { stillSteps: 300 }).stillCritPct).toBe(64);

    // Non-rifle weapon cannot activate crit_still even at 300 stillSteps.
    expect(sheet(batonEquipped, { stillSteps: 300 }).stillCritPct).toBeUndefined();
    expect(conditionalStats(batonEquipped, { stillSteps: 300 })).toEqual({});
  });

  test('armor_in_paint only adds armor when inPaint is true', () => {
    const equipped = makeEquipped({
      chest: makeItem('chest', [{ id: 'armor_in_paint', stat: 'armor', value: 5, paradox: false }], {
        stats: { armor: 10 },
      }),
    });

    expect(isAffixActive('armor_in_paint', { inPaint: false })).toBe(false);
    expect(isAffixActive('armor_in_paint', { inPaint: true })).toBe(true);

    expect(sheet(equipped).armor).toBe(10);
    expect(sheet(equipped, { inPaint: false }).armor).toBe(10);
    expect(sheet(equipped, { inPaint: true }).armor).toBe(15);
    expect(conditionalStats(equipped, { inPaint: true })).toEqual({ armor: 5 });
  });

  test('speed_after_dodge only adds moveSpeedPct within 120 steps after a dodge starts', () => {
    const equipped = makeEquipped({
      boots: makeItem(
        'boots',
        [{ id: 'speed_after_dodge', stat: 'moveSpeedPct', value: 6, paradox: false }],
        {
          stats: { moveSpeedPct: 3 },
        },
      ),
    });

    expect(DODGE_BUFF_STEPS).toBe(120);
    expect(isAffixActive('speed_after_dodge')).toBe(false);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: -1 })).toBe(false);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: 0 })).toBe(true);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: 119 })).toBe(true);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: 120 })).toBe(true);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: 121 })).toBe(false);
    expect(isAffixActive('speed_after_dodge', { stepsSinceDodge: Number.NaN })).toBe(false);

    expect(sheet(equipped).moveSpeedPct).toBe(3);
    expect(sheet(equipped, { stepsSinceDodge: 119 }).moveSpeedPct).toBe(9);
    expect(sheet(equipped, { stepsSinceDodge: 121 }).moveSpeedPct).toBe(3);
    expect(conditionalStats(equipped, { stepsSinceDodge: 119 })).toEqual({ moveSpeedPct: 6 });
    expect(conditionalStats(equipped, { stepsSinceDodge: 121 })).toEqual({});
  });

  test('non-conditional and unknown affix ids stay active regardless of conditions', () => {
    expect(isAffixActive('flat_damage')).toBe(true);
    expect(isAffixActive('paradox_damage', {})).toBe(true);
    expect(isAffixActive('legacy_unknown_affix')).toBe(true);
  });
});

describe('T2 itemization direct-stat guardrails', () => {
  test('T1 (Common) has 0 affixes and T2 (Uncommon) rolls 1–2 flat/plain affixes with zero conditionals across all slots and weapon classes', () => {
    const rng = createRng(20260418);
    const inv = { nextId: 1 };
    const weaponClasses: readonly WeaponClass[] = ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'];

    for (const slot of ITEM_SLOTS) {
      for (let i = 0; i < 10; i++) {
        const wc = slot === 'weapon' ? weaponClasses[i % weaponClasses.length] : undefined;
        const t1 = generateItem(rng, inv, { tier: 1, level: 1 + (i % 10), kind: slot, weaponClass: wc });
        expect(t1.affixes).toHaveLength(0);

        const t2 = generateItem(rng, inv, {
          tier: 2,
          level: 1 + (i % 10),
          kind: slot,
          weaponClass: wc,
          allowExotic: wc === 'proptool',
        });
        expect(t2.affixes.length).toBeGreaterThanOrEqual(1);
        expect(t2.affixes.length).toBeLessThanOrEqual(2);
        for (const af of t2.affixes) {
          expect(isConditional(af.id)).toBe(false);
          const group = AFFIX_BY_ID.get(af.id)?.group;
          expect(group === 'flat' || group === 'plain').toBe(true);
        }
      }
    }
  });

  test('rerolling a T2 affix never introduces a conditional affix', () => {
    const rng = createRng(9911);
    const inv = { nextId: 1 };
    for (const slot of ITEM_SLOTS) {
      const item = generateItem(rng, inv, { tier: 2, level: 5, kind: slot });
      for (let r = 0; r < 10; r++) {
        rerollAffix(rng, item, 0);
        for (const af of item.affixes) {
          expect(isConditional(af.id)).toBe(false);
          const group = AFFIX_BY_ID.get(af.id)?.group;
          expect(group === 'flat' || group === 'plain').toBe(true);
        }
      }
    }
  });

  test('T4+ still rolls conditional affixes and T3/T5/T6 still include refund affixes', () => {
    const rng = createRng(7744);
    const inv = { nextId: 1 };

    let t4Conditionals = 0;
    for (let i = 0; i < 60; i++) {
      const item = generateItem(rng, inv, { tier: 4, level: 12 });
      t4Conditionals += item.affixes.filter((af) => isConditional(af.id)).length;
    }
    expect(t4Conditionals).toBeGreaterThan(0);

    for (const tier of [3, 5, 6] as const) {
      const item = generateItem(rng, inv, { tier, level: 15 });
      expect(item.affixes.some((af) => AFFIX_BY_ID.get(af.id)?.group === 'refund')).toBe(true);
    }
  });
});
