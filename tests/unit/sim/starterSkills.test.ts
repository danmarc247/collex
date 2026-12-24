import { describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { getSkillLoadout, SKILL_DEFS, type SkillEvent } from '../../../src/sim/systems/skills';
import { noActions } from '../../../src/sim/world/actions';
import { Player, Position } from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  makeSim,
  must,
  placePlayer,
  player,
  playerRec,
  refSim,
  spawn,
} from './helpers';

/** Boots with a skill, as a player finds them: a new character has none. */
function wearSkillBoots(sim: SimInternal): void {
  const i = inv(sim);
  const boots = generateItem(sim.rng.loot, i, { tier: 1, level: 1, kind: 'boots' });
  boots.grantedSkills = ['hydraulic_surge'];
  i.items.push(boots);
  step(sim, actions({ commands: [{ type: 'equip', itemId: boots.id }] }));
}

describe('Starter skills', () => {
  test('a new character has rebar_sweep on Slot 1 and an empty Slot 2 across scenes', () => {
    for (const scene of ['hub', 'stacks', 'reference'] as const) {
      const sim = makeSim({ seed: 7, scene });
      const i = inv(sim);
      const loadout = getSkillLoadout(sim);

      expect(i.equipped.weapon?.base).toBe('rebar_halberd');
      expect(i.equipped.weapon?.grantedSkills).toEqual(['rebar_sweep']);
      expect(i.equipped.boots).toBeNull();

      expect(loadout.slots[0]).toMatchObject({
        skillId: 'rebar_sweep',
        sourceSlot: 'weapon',
        sourceItemId: i.equipped.weapon?.id ?? null,
        charges: SKILL_DEFS.rebar_sweep.maxCharges,
        cooldownSteps: 0,
      });
      expect(loadout.slots[1].skillId).toBeNull();
      expect(loadout.slots[2].skillId).toBeNull();
      expect(loadout.slots[3].skillId).toBeNull();
    }
  });

  test('Lv 1 K-04 can cast both Slot 1 (rebar_sweep) and Slot 2 (hydraulic_surge) in combat', () => {
    const sim = refSim(13);
    wearSkillBoots(sim);
    invulnerable(sim);
    placePlayer(sim, 12, 12);

    const foe = spawn(sim, 'enforcer', 12, 13.8, { level: 5 });
    const startHp = hpOf(foe);
    const startZ = must(player(sim).get(Position)).z;

    // Cast Slot 2 (hydraulic_surge) forward into the enemy.
    step(sim, actions({ skill2: true, aimX: 12, aimZ: 15 }));
    const surgeCast = sim.events.find((e) => (e as unknown as SkillEvent).type === 'skillCast') as
      | SkillEvent
      | undefined;
    expect(surgeCast).toMatchObject({ type: 'skillCast', slot: 1, skillId: 'hydraulic_surge' });

    const surgeDef = SKILL_DEFS.hydraulic_surge;
    let sawSurgeHit = false;
    for (let s = 0; s < surgeDef.windupSteps + surgeDef.activeSteps + surgeDef.recoverySteps; s++) {
      step(sim, noActions());
      if (
        sim.events.some(
          (e) =>
            (e as unknown as SkillEvent).type === 'skillHit' &&
            (e as unknown as SkillEvent).slot === 1 &&
            (e as unknown as SkillEvent).skillId === 'hydraulic_surge',
        )
      ) {
        sawSurgeHit = true;
      }
    }
    const afterSurgeZ = must(player(sim).get(Position)).z;
    expect(afterSurgeZ).toBeGreaterThan(startZ + 0.5);
    expect(sawSurgeHit).toBe(true);
    expect(hpOf(foe)).toBeLessThan(startHp);

    // Refill energy, reposition near a fresh foe, and cast Slot 1 (rebar_sweep).
    const p = playerRec(sim);
    p.energy = p.energyMax;
    player(sim).set(Player, p);
    placePlayer(sim, 12, 12);
    const foe2 = spawn(sim, 'enforcer', 12, 13.5, { level: 5 });
    const foe2StartHp = hpOf(foe2);

    step(sim, actions({ skill1: true, aimX: 12, aimZ: 14 }));
    const sweepCast = sim.events.find((e) => (e as unknown as SkillEvent).type === 'skillCast') as
      | SkillEvent
      | undefined;
    expect(sweepCast).toMatchObject({ type: 'skillCast', slot: 0, skillId: 'rebar_sweep' });

    const sweepDef = SKILL_DEFS.rebar_sweep;
    let sawSweepHit = false;
    for (let s = 0; s < sweepDef.windupSteps + sweepDef.activeSteps + sweepDef.recoverySteps; s++) {
      step(sim, noActions());
      if (
        sim.events.some(
          (e) =>
            (e as unknown as SkillEvent).type === 'skillHit' &&
            (e as unknown as SkillEvent).slot === 0 &&
            (e as unknown as SkillEvent).skillId === 'rebar_sweep',
        )
      ) {
        sawSweepHit = true;
      }
    }
    expect(sawSweepHit).toBe(true);
    expect(hpOf(foe2)).toBeLessThan(foe2StartHp);
  });

  test('swapping starter weapon updates Slot 1 while preserving hydraulic_surge in Slot 2', () => {
    const sim = refSim(7);
    wearSkillBoots(sim);
    addBagKit(sim.rng.loot, inv(sim));
    const i = inv(sim);
    const baton = i.items.find((it) => it.weaponClass === 'baton');
    expect(baton).toBeDefined();

    step(sim, actions({ commands: [{ type: 'equip', itemId: must(baton).id }] }));
    const loadout = getSkillLoadout(sim);
    expect(loadout.slots[0].skillId).toBe('arc_discharge');
    expect(loadout.slots[1].skillId).toBe('hydraulic_surge');
    expect(loadout.slots[1].sourceSlot).toBe('boots');
  });

  test('restoring a save with unequipped boots does not re-inject starter boots', () => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    inv(sim).equipped.boots = null;
    const saved = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(saved).not.toBeNull();

    const restored = createSim({ seed: 7, scene: 'hub', save: must(saved) }) as SimInternal;
    try {
      expect(inv(restored).equipped.boots).toBeNull();
      const loadout = getSkillLoadout(restored);
      expect(loadout.slots[0].skillId).toBe('rebar_sweep');
      expect(loadout.slots[1].skillId).toBeNull();
    } finally {
      destroySim(restored);
    }
  });
});
