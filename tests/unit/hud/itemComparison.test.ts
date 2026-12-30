import { describe, expect, test, vi } from 'vitest';
import { affixRange } from '../../../src/game/hud/character/characterMath';
import { deriveModel } from '../../../src/game/hud/character/model';
import { createCharacterUpdates } from '../../../src/game/hud/inventory/characterUpdates';
import { compareItem, hitText, type ItemComparison } from '../../../src/game/hud/inventory/comparison';
import { equipmentSig } from '../../../src/game/hud/itemview';
import { skillNumbers } from '../../../src/game/hud/skillNumbers';
import {
  resolveSkillCategories,
  type SkillProviderContext,
} from '../../../src/game/hud/skillProviderRegistry';
import type { HudState } from '../../../src/game/hud/state';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem, starterInventory } from '../../../src/sim/items';
import type { Affix, Item, ItemSlot, Tier } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { CHASSIS_PROFILE_IDS, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { refreshStats } from '../../../src/sim/systems/flow';
import * as loadouts from '../../../src/sim/systems/loadoutPreview';
import { noActions } from '../../../src/sim/world/actions';
import { Health, Run } from '../../../src/sim/world/traits';
import { inv, runState } from '../sim/helpers';

/* honest-item-and-skill-numbers: what the bag promises about an item. */

let ids = 1;
function gear(kind: Item['kind'], p: Partial<Item> = {}): Item {
  return {
    id: ids++,
    kind,
    base: 'x',
    name: `${kind} ${ids}`,
    tier: 4,
    level: 6,
    weaponClass: kind === 'weapon' ? 'halberd' : null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 1,
    ...p,
  } as Item;
}
const affix = (id: string, stat: Affix['stat'], value: number): Affix => ({
  id,
  stat,
  value,
  paradox: false,
});

type Chassis = (typeof CHASSIS_PROFILE_IDS)[number];
type Worn = Pick<HudState, 'equipped' | 'character'>;
function worn(
  items: Partial<Record<ItemSlot, Item>>,
  level = 9,
  chassis: Chassis = 'vanguard_breacher',
): Worn {
  const none = { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null };
  return {
    equipped: { ...none, ...items },
    character: {
      level,
      xp: 0,
      xpNext: 100,
      weaponClass: items.weapon?.weaponClass ?? 'baton',
      hasWeapon: !!items.weapon,
      chassisProfileId: chassis,
    },
  } as Worn;
}
function compare(s: Worn, item: Item): ItemComparison {
  const c = compareItem(s, item);
  if (!c) throw new Error('no comparison');
  return c;
}
const value = (c: ItemComparison, key: string) => {
  const v = c.values.find((x) => x.key === key);
  if (!v) throw new Error(key);
  return v;
};

describe('Item comparison', () => {
  test('Calibrated weapon: a bag weapon weaker than the worn one at calibration 10 is a loss', () => {
    const wornWeapon = gear('weapon', { stats: { damage: 30 }, calibration: 10 });
    const c = compare(worn({ weapon: wornWeapon }), gear('weapon', { stats: { damage: 34 } }));
    expect(value(c, 'hit').delta).toBeLessThan(0);
    expect(value(c, 'dps').delta).toBeLessThan(0);
    expect(c.stats.find((d) => d.stat === 'damage')?.delta).toBeLessThan(0);
  });

  test('Conditional affix: the four values do not move and the bonus is listed with its condition', () => {
    const rifle = { weaponClass: 'rifle', stats: { damage: 20 } } as const;
    const still = gear('weapon', { ...rifle, affixes: [affix('crit_still', 'stillCritPct', 18)] });
    const c = compare(worn({ weapon: gear('weapon', rifle) }), still);
    expect(c.values.map((v) => v.delta)).toEqual([0, 0, 0, 0]);
    expect(c.stats).toEqual([]);
    expect(c.conditional).toHaveLength(1);
    expect(c.conditional[0]?.gained).toBe(true);
    expect(c.conditional[0]?.text).toMatch(/18.*still/i);
    // The other way round it is a loss, and the same bonus on both sides is no news.
    expect(compare(worn({ weapon: still }), gear('weapon', rifle)).conditional[0]?.gained).toBe(false);
    expect(compare(worn({ weapon: still }), { ...still, id: 999 }).conditional).toEqual([]);
  });

  test('a faster weapon with the smaller hit shows both', () => {
    const c = compare(
      worn({ weapon: gear('weapon', { stats: { damage: 30 } }) }),
      gear('weapon', { weaponClass: 'baton', stats: { damage: 24 } }),
    );
    expect(value(c, 'hit').delta).toBeLessThan(0);
    expect(value(c, 'dps').delta).toBeGreaterThan(0);
  });

  test('Ailments are listed, not counted: a baton gains Shock, another baton is no news', () => {
    const halberd = gear('weapon', { weaponClass: 'halberd', stats: { damage: 30 } });
    const baton = gear('weapon', { weaponClass: 'baton', stats: { damage: 24 } });
    const shock = (gained: boolean) => [
      { text: expect.stringMatching(/^Builds up Shock: up to 60 %/), gained },
    ];
    expect(compare(worn({ weapon: halberd }), baton).conditional).toEqual(shock(true));
    expect(compare(worn({ weapon: baton }), halberd).conditional).toEqual(shock(false));
    expect(compare(worn({ weapon: baton }), { ...baton, id: 998 }).conditional).toEqual([]);
  });

  test('an empty slot is compared too; a module has no slot and no comparison', () => {
    const c = compare(worn({}), gear('chest', { stats: { armor: 9, retention: 15 } }));
    expect(value(c, 'armor').delta).toBe(9);
    expect(value(c, 'integrity').delta).toBe(15);
    expect(compareItem(worn({}), gear('lens'))).toBeNull();
  });

  test('Comparison is true: after equipping, the sheet shows the promised values', () => {
    const rng = createRng(77);
    for (let i = 0; i < 40; i++) {
      const chassis = CHASSIS_PROFILE_IDS[i % CHASSIS_PROFILE_IDS.length] ?? 'arc_technician';
      const sim = createSim({ seed: 100 + i, scene: 'reference' }) as SimInternal;
      sim.world.set(Run, { ...runState(sim), level: 1 + i });
      setActiveChassisProfile(sim, chassis);
      const bag = inv(sim);
      const roll = (kind: ItemSlot) =>
        generateItem(rng, bag, { tier: (1 + (i % 5)) as Tier, level: 1 + i, kind });
      const kinds = ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
      for (const k of kinds) bag.equipped[k] = roll(k);
      const kind = kinds[i % kinds.length] ?? 'weapon';
      const item = roll(kind);
      bag.items.push(item);
      refreshStats(sim);
      const pe = sim.player;
      if (pe) {
        const h = pe.get(Health);
        if (h) pe.set(Health, { hp: h.max, max: h.max });
      }
      refreshStats(sim);

      const promised = compare(worn({ ...bag.equipped } as Record<ItemSlot, Item>, 1 + i, chassis), item);
      step(sim, { ...noActions(), commands: [{ type: 'equip', itemId: item.id }] });
      expect(inv(sim).equipped[kind]?.id).toBe(item.id);
      const m = deriveModel(worn({ ...inv(sim).equipped } as Record<ItemSlot, Item>, 1 + i, chassis), null);
      const shown = [m.numbers.averageHit, m.numbers.dps, m.numbers.maxHp, m.numbers.armor];
      expect(promised.values.map((v) => v.after)).toEqual(shown);
      expect(m.stats).toEqual(sim.p.stats);
      destroySim(sim);
    }
  });
});

describe('The sheet', () => {
  test('Chassis change: another profile gives other values', () => {
    const gearOn = { weapon: gear('weapon', { stats: { damage: 30 } }) };
    const hits = CHASSIS_PROFILE_IDS.map((id) => deriveModel(worn(gearOn, 20, id), null).numbers.dps);
    expect(new Set(hits).size).toBe(CHASSIS_PROFILE_IDS.length);
  });

  test('several hits per attack are written as such', () => {
    expect(hitText(3.94, 9)).toBe('3.9 ×9');
    expect(hitText(12.5, 1)).toBe('12.5');
  });
});

describe('Affix ranges', () => {
  test('Range contains the value: 1,000 seeded items', () => {
    const rng = createRng(4242);
    const bag = starterInventory(createRng(1));
    const outside: string[] = [];
    let seen = 0;
    for (let i = 0; i < 1000; i++) {
      const item = generateItem(rng, bag, { tier: (1 + (i % 6)) as Tier, level: 1 + (i % 60) });
      for (const a of item.affixes) {
        seen++;
        const r = affixRange(a, item.level);
        if (!r.known || a.value < r.min || a.value > r.max) {
          outside.push(`${a.id} lv${item.level}: ${a.value} not in ${r.min}..${r.max}`);
        }
      }
    }
    expect(seen).toBeGreaterThan(1000);
    expect(outside).toEqual([]);
  });
});

describe('Skill numbers', () => {
  const ctx = (damage: number, affixes: Affix[] = [], level = 9): SkillProviderContext => ({
    characterLevel: level,
    chassisProfileId: 'arc_technician',
    equipped: { weapon: gear('weapon', { stats: { damage }, affixes }) } as SkillProviderContext['equipped'],
    boundSlots: [null, null, null, null],
  });
  const all = (c: SkillProviderContext) => resolveSkillCategories(c).flatMap((k) => k.skills);
  const metric = (c: SkillProviderContext, id: string, label: string) => {
    const item = all(c).find((s) => s.skillId === id);
    if (!item) throw new Error(id);
    return skillNumbers(item, c).metrics.find(([l]) => l === label)?.[1] ?? '';
  };

  test('Weapon swap: a stronger weapon raises the shown damage', () => {
    expect(Number(metric(ctx(60), 'arc_discharge', 'Avg hit'))).toBeGreaterThan(
      Number(metric(ctx(20), 'arc_discharge', 'Avg hit')),
    );
  });

  test('every damaging skill shows hit, damage per second, energy and cooldown, and none a bare factor', () => {
    const c = ctx(30);
    // These two have a test of their own below.
    const special = ['return_policy', 'capacitor_overdrive'];
    for (const item of all(c).filter((s) => !special.includes(s.skillId))) {
      const { metrics, leftOut } = skillNumbers(item, c);
      const shown = Object.fromEntries(metrics);
      expect(shown['Avg hit']).toMatch(/^\d+\.\d( ×\d+)?$/);
      expect(shown.DPS).toMatch(/^\d+\.\d$/);
      expect(shown.Energy).toMatch(/^\d+ EN$/);
      expect(shown.Cooldown).toMatch(/^\d+\.\ds$/);
      expect(leftOut.length).toBeGreaterThan(0);
    }
    expect(metric(c, 'cryo_vent', 'Avg hit')).toContain('×5');
  });

  test('skills that last show how long, the zone all its hits, the buff no damage', () => {
    const c = ctx(30);
    const shown = (id: string) => {
      const item = all(c).find((s) => s.skillId === id);
      if (!item) throw new Error(id);
      return Object.fromEntries(skillNumbers(item, c).metrics);
    };
    expect(shown('rail_lock')).toMatchObject({
      'Strikes after': '0.8s',
      'Range / AoE': '2.4m AoE, 9.0m away',
    });
    expect(shown('slurry_trench')).toMatchObject({ Lasts: '4.0s', 'Range / AoE': '2.5m AoE, 6.0m away' });
    expect(shown('slurry_trench')['Avg hit']).toContain('×8');
    const back = shown('return_policy');
    expect(back.Lasts).toBe('1.0s');
    expect(back['Avg hit']).toMatch(/^\d+\.\d$/);
    expect(back).not.toHaveProperty('DPS');
    const boost = shown('capacitor_overdrive');
    expect(boost).toMatchObject({ Lasts: '5.0s', 'Range / AoE': 'Self' });
    expect(boost).not.toHaveProperty('DPS');
    expect(boost).not.toHaveProperty('Avg hit');
  });

  test('conditional damage bonuses are named as left out', () => {
    const c = ctx(30, [affix('dmg_vs_elites', 'damagePct', 14)]);
    const item = all(c).find((s) => s.skillId === 'arc_discharge');
    if (!item) throw new Error('no skill');
    expect(skillNumbers(item, c).leftOut.join(' ')).toMatch(/14% Damage vs\. Elites/);
    expect(skillNumbers(item, c).leftOut).toContain('Counted without ailments on the target.');
    expect(item.description).toMatch(/Builds up Shock/);
  });
});

test.each([29, 30])('level %i only projects the displayed loadouts', (level) => {
  const state = worn({}, level);
  const weapon = gear('weapon');
  const preview = vi.spyOn(loadouts, 'previewLoadout');
  try {
    deriveModel(state, null);
    expect(preview.mock.calls.map((call) => call[1])).toEqual([level]);
    preview.mockClear();
    deriveModel(state, weapon);
    expect(preview.mock.calls.map((call) => call[1])).toEqual([level, level]);
    preview.mockClear();
    compareItem(state, weapon);
    expect(preview.mock.calls.map((call) => call[1])).toEqual([level, level]);
    preview.mockClear();
    compareItem(state, gear('lens'));
    expect(preview).not.toHaveBeenCalled();
  } finally {
    preview.mockRestore();
  }
});

test('hover projects just the replacement and shares it with the inspector', () => {
  const state = { ...worn({ weapon: gear('weapon') }), hp: 100, hpMax: 100, energyMax: 50, friction: 0 };
  const column = vi.fn();
  const updates = createCharacterUpdates(vi.fn(), column);
  const draw = (item: Item | null) => updates.update(state, item, equipmentSig(state.equipped));
  const weapon = gear('weapon', { stats: { damage: 35 } });
  const project = vi.spyOn(loadouts, 'previewLoadout');
  try {
    draw(null);
    project.mockClear();
    draw(weapon);
    const first = updates.compare(state, weapon);
    expect(project).toHaveBeenCalledTimes(1);
    draw(null);
    expect(project).toHaveBeenCalledTimes(1);
    expect(column).toHaveBeenCalledTimes(1);
    weapon.stats.damage = 55;
    draw(weapon);
    const next = updates.compare(state, weapon);
    expect(project).toHaveBeenCalledTimes(2);
    expect(next).not.toEqual(first);
    expect(next).toEqual(compareItem(state, weapon));
    state.equipped.weapon = gear('weapon', { stats: { damage: 50 } });
    draw(weapon);
    expect(updates.compare(state, weapon)).toEqual(compareItem(state, weapon));
    expect(column).toHaveBeenCalledTimes(2);
    draw(null);
    expect(updates.compare(state, weapon)).toEqual(compareItem(state, weapon));
  } finally {
    project.mockRestore();
  }
});

test('a swap shows gained and lost socket skills once, excluding grants kept elsewhere', () => {
  const lens = gear('lens', { grantedSkills: ['cryo_vent'] });
  const old = gear('head', { sockets: { lens, cue: null } });
  const next = gear('head', { grantedSkills: ['sodium_flare'] });
  const changes = compareItem(worn({ head: old }, 1), next)?.conditional;
  expect(changes).toContainEqual({ skill: true, text: 'Skill · Cryo-Aerosol Vent', gained: false });
  expect(changes).toContainEqual({ skill: true, text: 'Skill · Sodium Flare', gained: true });
  expect(
    compareItem(worn({ head: old, boots: gear('boots', { grantedSkills: ['cryo_vent'] }) }, 1), next)
      ?.conditional,
  ).not.toContainEqual({ skill: true, text: 'Skill · Cryo-Aerosol Vent', gained: false });
});

test('a chassis-granted ability is still available after removing its item', () => {
  const old = gear('head', { grantedSkills: ['rebar_sweep'] });
  expect(compareItem(worn({ head: old }, 6), gear('head'))?.conditional).toEqual([]);
});
