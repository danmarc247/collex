import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { priceOf } from '../../../src/sim/economy';
import { computeValue, generateItem } from '../../../src/sim/items';
import { type ItemSlot, type Tier, WEAPON_CLASSES, type WeaponClass } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { getSkillLoadout, SKILL_DEFS, type SkillEvent, type SkillId } from '../../../src/sim/systems/skills';
import { noActions } from '../../../src/sim/world/actions';
import { actions, hpOf, inv, invulnerable, makeSim, placePlayer, refSim, spawn } from './helpers';

const ARMOR_SLOTS: readonly Exclude<ItemSlot, 'weapon'>[] = ['head', 'chest', 'gloves', 'boots', 'lanyard'];

const EXPECTED_PRIMARY_SKILL: Record<WeaponClass, SkillId> = {
  halberd: 'rebar_sweep',
  baton: 'arc_discharge',
  shotgun: 'pneumatic_breach',
  rifle: 'rail_overwatch',
  proptool: 'sodium_flare',
};

function isValidSkillId(id: string): id is SkillId {
  return Object.hasOwn(SKILL_DEFS, id);
}

describe('Live grantedSkills generation on items and starter gear', () => {
  test('generateItem stamps deterministic, unique SKILL_DEFS skills on weapons scaled by tier (1 on T1-T2, up to 2/3/4 on T3/T4/T5, one fixed on T6)', () => {
    const expectedCaps: Record<Tier, { min: number; max: number }> = {
      1: { min: 1, max: 1 },
      2: { min: 1, max: 1 },
      3: { min: 1, max: 2 },
      4: { min: 1, max: 3 },
      5: { min: 1, max: 4 },
      6: { min: 1, max: 1 },
    };

    for (const tier of [1, 2, 3, 4, 5, 6] as const) {
      const rngA = createRng(500 + tier);
      const rngB = createRng(500 + tier);
      const invA = { nextId: 1 };
      const invB = { nextId: 1 };
      const seenCounts = new Set<number>();

      for (let i = 0; i < 60; i++) {
        const wc = WEAPON_CLASSES[i % WEAPON_CLASSES.length] as WeaponClass;
        const opts = { tier, level: tier * 4, kind: 'weapon' as const, weaponClass: wc, allowExotic: true };
        const a = generateItem(rngA, invA, opts);
        const b = generateItem(rngB, invB, opts);

        expect(a.grantedSkills).toEqual(b.grantedSkills);
        const skills = a.grantedSkills ?? [];
        expect(skills.length).toBeGreaterThanOrEqual(expectedCaps[tier].min);
        expect(skills.length).toBeLessThanOrEqual(expectedCaps[tier].max);
        expect(new Set(skills).size).toBe(skills.length);
        expect(skills[0]).toBe(EXPECTED_PRIMARY_SKILL[wc]);
        for (const id of skills) {
          expect(isValidSkillId(id)).toBe(true);
        }
        seenCounts.add(skills.length);
      }

      expect(seenCounts.has(expectedCaps[tier].max)).toBe(true);
    }
  });

  test('T1-T2 armor/lanyards grant 0 skills, while T3+ armor/lanyards always grant 1 utility/defensive skill', () => {
    for (const slot of ARMOR_SLOTS) {
      for (const tier of [1, 2] as const) {
        const rng = createRng(100 + tier);
        const idSrc = { nextId: 1 };
        for (let i = 0; i < 20; i++) {
          const item = generateItem(rng, idSrc, { tier, level: 1, kind: slot });
          expect(item.grantedSkills ?? []).toEqual([]);
        }
      }

      const rng = createRng(300 + ARMOR_SLOTS.indexOf(slot));
      const idSrc = { nextId: 1 };
      const counts = new Set<number>();
      for (let i = 0; i < 40; i++) {
        const item = generateItem(rng, idSrc, { tier: 3, level: 6, kind: slot });
        const skills = item.grantedSkills ?? [];
        expect(skills.length).toBeLessThanOrEqual(1);
        for (const id of skills) {
          expect(isValidSkillId(id)).toBe(true);
        }
        counts.add(skills.length);
      }
      expect(counts.has(0)).toBe(false);
      expect(counts.has(1)).toBe(true);
    }

    const t5ChestRng = createRng(905);
    const t5Chest = Array.from({ length: 20 }, (_, i) =>
      generateItem(t5ChestRng, { nextId: i + 1 }, { tier: 5, level: 20, kind: 'chest' }),
    );
    expect(t5Chest.some((item) => (item.grantedSkills?.length ?? 0) === 1)).toBe(true);
    expect(t5Chest.every((item) => (item.grantedSkills?.length ?? 0) === 1)).toBe(true);
  });

  test('grantedSkills does not alter computeValue() or priceOf()', () => {
    const rng = createRng(77);
    const idSrc = { nextId: 1 };
    for (const tier of [1, 2, 3, 4, 5, 6] as const) {
      const item = generateItem(rng, idSrc, { tier, level: 10, kind: 'weapon' });
      expect((item.grantedSkills ?? []).length).toBeGreaterThanOrEqual(1);
      const originalValue = item.value;
      const originalPrice = priceOf(item);
      const withoutSkills = { ...item, grantedSkills: [] };
      expect(computeValue(withoutSkills)).toBe(originalValue);
      expect(priceOf(withoutSkills)).toBe(originalPrice);
    }
  });

  test('createSim spawns starter weapon(s) with active skills and syncGrantedSkills populates [1] ready to cast immediately', () => {
    for (const scene of ['hub', 'stacks'] as const) {
      const sim = makeSim({ seed: 7, scene });
      const i = inv(sim);

      expect(i.equipped.weapon?.weaponClass).toBe('halberd');
      expect(i.equipped.weapon?.grantedSkills).toEqual(['rebar_sweep']);
      for (const bagItem of i.items) {
        if (bagItem.kind === 'weapon' && bagItem.weaponClass) {
          expect(bagItem.grantedSkills).toEqual([EXPECTED_PRIMARY_SKILL[bagItem.weaponClass]]);
        }
      }

      const loadout = getSkillLoadout(sim);
      expect(loadout.slots[0].skillId).toBe('rebar_sweep');
      expect(loadout.slots[0].sourceSlot).toBe('weapon');
      expect(loadout.slots[0].sourceItemId).toBe(i.equipped.weapon?.id ?? null);
      expect(loadout.slots[0].charges).toBeGreaterThanOrEqual(1);
      expect(loadout.slots[0].cooldownSteps).toBe(0);
    }
  });

  test('K-04 can cast starter slot [1] immediately in step() and equip T5 weapons to fill [1]-[4]', () => {
    const sim = refSim(19);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const foe = spawn(sim, 'enforcer', 12, 14, { level: 5 });
    const startHp = hpOf(foe);

    // Cast starter [1] (rebar_sweep) on first gameplay step with zero manual setup.
    step(sim, actions({ skill1: true, aimX: 12, aimZ: 14 }));
    const castEv = sim.events.find((e) => (e as unknown as SkillEvent).type === 'skillCast') as
      | SkillEvent
      | undefined;
    expect(castEv).toMatchObject({ type: 'skillCast', slot: 0, skillId: 'rebar_sweep' });

    const def = SKILL_DEFS.rebar_sweep;
    let sawHit = false;
    for (let s = 0; s < def.windupSteps + def.activeSteps + def.recoverySteps; s++) {
      step(sim, noActions());
      if (
        sim.events.some(
          (e) => (e as unknown as SkillEvent).type === 'skillHit' && (e as unknown as SkillEvent).slot === 0,
        )
      ) {
        sawHit = true;
      }
    }
    expect(sawHit).toBe(true);
    expect(!sim.world.has(foe) || hpOf(foe) < startHp).toBe(true);

    // Equip a rolled Tier 5 weapon carrying 4 skills and confirm slots [1]-[4] populate.
    const i = inv(sim);
    let fourSkillWeapon = generateItem(sim.rng.loot, i, { tier: 5, level: 25, kind: 'weapon' });
    for (let tries = 0; tries < 20 && (fourSkillWeapon.grantedSkills?.length ?? 0) < 4; tries++) {
      fourSkillWeapon = generateItem(sim.rng.loot, i, { tier: 5, level: 25, kind: 'weapon' });
    }
    expect(fourSkillWeapon.grantedSkills).toHaveLength(4);
    i.items.push(fourSkillWeapon);
    step(sim, actions({ commands: [{ type: 'equip', itemId: fourSkillWeapon.id }] }));

    const loadout = getSkillLoadout(sim);
    expect(loadout.slots.map((s) => s.skillId)).toEqual(fourSkillWeapon.grantedSkills);
  });
});
