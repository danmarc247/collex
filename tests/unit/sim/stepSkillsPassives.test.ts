import { describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import type { Item, ItemSlot } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { summarize, summarizeForHooks } from '../../../src/sim/summary';
import { summarizeAilments } from '../../../src/sim/systems/ailments';
import { hurtPlayer, spawnEnemy } from '../../../src/sim/systems/combat';
import { getSkillLoadout, SKILL_DEFS, type SkillEvent, type SkillId } from '../../../src/sim/systems/skills';
import {
  getPassiveSkillsState,
  PASSIVE_DEFS,
  type PassiveProcEvent,
  recomputePassiveUnlocks,
  type SurvivalPassiveId,
} from '../../../src/sim/systems/survivalPassives';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import {
  Enemy,
  Health,
  Inventory,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  must,
  placePlayer,
  player,
  playerRec,
  refSim,
  spawn,
} from './helpers';

function makeSkillItem(
  sim: SimInternal,
  slot: ItemSlot,
  grantedSkills: SkillId[],
  extra?: Partial<Item>,
): Item {
  const i = inv(sim);
  const item = generateItem(sim.rng.loot, i, { tier: 2, level: 1, kind: slot });
  item.grantedSkills = [...grantedSkills];
  if (extra) Object.assign(item, extra);
  return item;
}

function collectSimEvents(sim: SimInternal): unknown[] {
  return [...sim.events];
}

function equipFourSkills(sim: SimInternal) {
  const i = inv(sim);
  if (i.equipped.weapon) i.equipped.weapon.grantedSkills = [];
  i.equipped.head = makeSkillItem(sim, 'head', ['arc_discharge']);
  i.equipped.gloves = makeSkillItem(sim, 'gloves', ['sodium_flare']);
  i.equipped.boots = makeSkillItem(sim, 'boots', ['hydraulic_surge']);
  i.equipped.lanyard = makeSkillItem(sim, 'lanyard', ['telemetry_ping']);
}

test('two seed-7 combat runs reproduce all four casts and enemy states for 360 steps', () => {
  function replay() {
    const sim = refSim(7);
    try {
      invulnerable(sim);
      placePlayer(sim, 12, 12);
      spawn(sim, 'enforcer', 12, 14.5, { level: 30 });
      equipFourSkills(sim);
      const casts = [];
      const keys = ['skill1', 'skill2', 'skill3', 'skill4'] as const;
      const trace = [];
      for (let tick = 0; tick < 360; tick++) {
        const input = actions({ aimX: 12, aimZ: 14.5 });
        const key = tick % 90 === 1 ? keys[Math.floor(tick / 90)] : undefined;
        if (key) input[key] = true;
        step(sim, input);
        for (const event of collectSimEvents(sim) as SkillEvent[]) {
          if (event.type === 'skillCast') casts.push(event.skillId);
        }
        const enemies = sim.world.query(Enemy).map((e) => [e.get(Enemy), e.get(Position), e.get(Health)]);
        const snapshot = summarizeForHooks(sim);
        expect(snapshot.player?.activeSkills).toEqual(getSkillLoadout(sim));
        expect(snapshot.player?.passives).toEqual(getPassiveSkillsState(sim));
        trace.push(JSON.stringify({ snapshot, enemies }));
      }
      expect(casts).toEqual(['arc_discharge', 'sodium_flare', 'hydraulic_surge', 'telemetry_ping']);
      return trace;
    } finally {
      destroySim(sim);
    }
  }
  const first = replay();
  for (const [tick, frame] of replay().entries()) expect(frame, `step ${tick + 1}`).toBe(first[tick]);
});

describe('step() wiring for 1-2-3-4 item-granted active skills', () => {
  test('syncs equipped skill items, casts slots 1..4 through step(), hits enemies, and ticks cooldowns deterministically', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);

    const foe = spawn(sim, 'enforcer', 12, 14.5, { level: 5 });
    const startHp = hpOf(foe);

    equipFourSkills(sim);

    // Stepping with no skill input syncs loadout slots 0..3 in ITEM_SLOTS order (head, gloves, boots, lanyard).
    step(sim, noActions());
    const loadout = getSkillLoadout(sim);
    expect(loadout.slots.map((s) => s.skillId)).toEqual([
      'arc_discharge',
      'sodium_flare',
      'hydraulic_surge',
      'telemetry_ping',
    ]);

    // Cast slot 1 (arc_discharge) via actions.skill1.
    const events: unknown[] = [];
    step(sim, actions({ skill1: true, aimX: 12, aimZ: 14.5 }));
    events.push(...collectSimEvents(sim));

    expect(events.some((e) => (e as SkillEvent).type === 'skillCast' && (e as SkillEvent).slot === 0)).toBe(
      true,
    );
    expect(loadout.slots[0].phase).toBe('windup');
    expect(loadout.slots[0].charges).toBe(0);

    // Advance through windup + active + recovery + remaining cooldown via step().
    const def0 = SKILL_DEFS.arc_discharge;
    for (let s = 0; s < def0.cooldownSteps; s++) {
      step(sim, noActions());
      events.push(...collectSimEvents(sim));
    }

    expect(hpOf(foe)).toBeLessThan(startHp);
    expect(events.some((e) => (e as SkillEvent).type === 'skillHit' && (e as SkillEvent).slot === 0)).toBe(
      true,
    );
    expect(events.some((e) => (e as SkillEvent).type === 'skillReady' && (e as SkillEvent).slot === 0)).toBe(
      true,
    );
    expect(loadout.slots[0].charges).toBe(1);
    expect(loadout.slots[0].phase).toBe('idle');

    // Refill energy & verify slots 2, 3, and 4 cast via actions.skill2..skill4.
    for (const [slotIdx, key, expectedId] of [
      [1, 'skill2', 'sodium_flare'],
      [2, 'skill3', 'hydraulic_surge'],
      [3, 'skill4', 'telemetry_ping'],
    ] as const) {
      const p = playerRec(sim);
      p.energy = p.energyMax;
      player(sim).set(Player, p);

      step(sim, actions({ [key]: true, aimX: 12, aimZ: 15 }));
      const castEv = sim.events.find((e) => (e as unknown as SkillEvent).type === 'skillCast') as
        | SkillEvent
        | undefined;
      expect(castEv).toMatchObject({ type: 'skillCast', slot: slotIdx, skillId: expectedId });

      const def = SKILL_DEFS[expectedId];
      for (let s = 0; s < def.windupSteps + def.activeSteps + def.recoverySteps; s++) {
        step(sim, noActions());
      }
      expect(loadout.activeSlot).toBe(-1);
    }
  });

  test('processes assign_skill and swap_skill_slots commands deterministically inside step()', () => {
    const sim = refSim(11);
    const i = inv(sim);
    if (i.equipped.weapon) i.equipped.weapon.grantedSkills = [];
    const gloves = makeSkillItem(sim, 'gloves', ['arc_discharge']);
    const boots = makeSkillItem(sim, 'boots', ['sodium_flare']);
    i.items.push(gloves, boots);

    step(
      sim,
      actions({
        commands: [
          { type: 'equip', itemId: gloves.id },
          { type: 'equip', itemId: boots.id },
          { type: 'swap_skill_slots', a: 0, b: 1 },
          { type: 'assign_skill', slot: 3, skillId: 'arc_discharge' },
        ],
      }),
    );

    const loadout = getSkillLoadout(sim);
    expect(loadout.slots[0].skillId).toBe('sodium_flare');
    expect(loadout.slots[1].skillId).toBeNull();
    expect(loadout.slots[3].skillId).toBe('arc_discharge');

    // Clearing slot 3 persists across subsequent steps without auto-repopulating until gear changes.
    step(sim, actions({ commands: [{ type: 'assign_skill', slot: 3, skillId: null }] }));
    step(sim, noActions());
    expect(loadout.slots[3].skillId).toBeNull();
  });
});

describe('step() and combat wiring for survival passives', () => {
  test('triggers Emergency Capacitor cheat-death on lethal damage and ticks cooldown/shield in step()', () => {
    const sim = refSim(7);
    const passives = getPassiveSkillsState(sim);
    recomputePassiveUnlocks(passives, { explicit: ['emergency_capacitor'] });

    const pe = player(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: 10, max: h.max });

    const landed = hurtPlayer(sim, 50, 0, 0, 0, null);
    expect(landed).toBe(true);
    expect(must(sim.world.get(Run)).flow).toBe('playing');
    expect(hpOf(pe)).toBe(Math.round(h.max * PASSIVE_DEFS.emergency_capacitor.hpFloorPct * 10) / 10);
    expect(passives.capacitorShield).toBeGreaterThan(0);
    expect(passives.cooldowns.emergency_capacitor).toBe(PASSIVE_DEFS.emergency_capacitor.cooldownSteps);
    expect(sim.events).toContainEqual({
      type: 'passiveProc',
      passiveId: 'emergency_capacitor',
      phase: 'cheatDeath',
      value: hpOf(pe),
      cooldownSteps: PASSIVE_DEFS.emergency_capacitor.cooldownSteps,
    });

    // Step 120 times: shield expires on step 120 and cooldown ticks down deterministically.
    const stepEvents: unknown[] = [];
    for (let s = 0; s < PASSIVE_DEFS.emergency_capacitor.shieldDurationSteps; s++) {
      step(sim, noActions());
      stepEvents.push(...sim.events);
    }

    expect(passives.capacitorShield).toBe(0);
    expect(passives.cooldowns.emergency_capacitor).toBe(
      PASSIVE_DEFS.emergency_capacitor.cooldownSteps - PASSIVE_DEFS.emergency_capacitor.shieldDurationSteps,
    );
    expect(
      stepEvents.some(
        (e) =>
          (e as PassiveProcEvent).type === 'passiveProc' &&
          (e as PassiveProcEvent).passiveId === 'emergency_capacitor' &&
          (e as PassiveProcEvent).phase === 'expire',
      ),
    ).toBe(true);
  });

  test('integrates Reactive Carapace mitigation, Auto-Stim Injector, Evade Phase deflection, and Thermal Grounding', () => {
    const sim = refSim(9);
    placePlayer(sim, 12, 12);
    const passives = getPassiveSkillsState(sim);
    recomputePassiveUnlocks(passives, {
      explicit: ['reactive_carapace', 'auto_stim_injector', 'evade_phase', 'thermal_grounding'],
    });

    // 1. Reactive Carapace builds stacks on hit and decays after 240 idle steps.
    const pe = player(sim);
    const maxHp = must(pe.get(Health)).max;
    hurtPlayer(sim, 10, 0, 0, 0, null);
    expect(passives.carapaceStacks).toBe(1);
    expect(passives.carapaceSteps).toBe(PASSIVE_DEFS.reactive_carapace.durationSteps);

    for (let s = 0; s < PASSIVE_DEFS.reactive_carapace.durationSteps; s++) {
      step(sim, noActions());
    }
    expect(passives.carapaceStacks).toBe(0);

    // Scenario: Auto-Stim Injector fires the reusable injector below 20 percent HP
    inv(sim).stims = 2;
    pe.set(Health, { hp: Math.floor(maxHp * 0.15), max: maxHp });
    step(sim, noActions());
    expect(inv(sim).stims).toBe(2);
    expect(inv(sim).stimCooldown).toBe(900);
    expect(passives.cooldowns.auto_stim_injector).toBe(PASSIVE_DEFS.auto_stim_injector.cooldownSteps);
    expect(hpOf(pe)).toBeGreaterThan(Math.floor(maxHp * 0.15));
    expect(
      sim.events.some((e) => {
        const p = e as unknown as PassiveProcEvent;
        return p.type === 'passiveProc' && p.passiveId === 'auto_stim_injector' && p.phase === 'proc';
      }),
    ).toBe(true);

    // 3. Evade Phase arms on dodge and deflects an incoming enemy projectile after dodge iframes end.
    pe.set(Health, { hp: maxHp, max: maxHp });
    const pRec = playerRec(sim);
    pRec.energy = pRec.energyMax;
    pRec.dodgeCooldown = 0;
    pe.set(Player, pRec);

    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(passives.evadePhaseSteps).toBe(PASSIVE_DEFS.evade_phase.windowSteps - 1);
    expect(passives.evadeDeflectReady).toBe(true);

    // Wait out dodge iframes while evade_phase remains active.
    for (let s = 0; s < 20; s++) {
      step(sim, noActions());
    }
    expect(playerRec(sim).iframes).toBe(0);
    expect(passives.evadePhaseSteps).toBeGreaterThan(0);

    const pos = must(pe.get(Position));
    const proj = sim.world.spawn(
      Projectile({
        kind: 'zap',
        fromPlayer: false,
        damage: 25,
        ttl: 30,
        radius: 0.35,
        crit: false,
      }),
      Position({ x: pos.x, z: pos.z }),
      PrevPosition({ x: pos.x, z: pos.z }),
      Velocity({ x: 0.1, z: 0 }),
    );
    sim.projExtra.set(proj, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: pos.x,
      sz: pos.z,
      tx: pos.x,
      tz: pos.z,
      total: 30,
      source: 0,
    });

    const hpBeforeProj = hpOf(pe);
    step(sim, noActions());
    expect(hpOf(pe)).toBe(hpBeforeProj);
    expect(passives.evadeDeflectReady).toBe(false);
    expect(
      sim.events.some((e) => {
        const p = e as unknown as PassiveProcEvent;
        return p.type === 'passiveProc' && p.passiveId === 'evade_phase' && p.phase === 'deflect';
      }),
    ).toBe(true);

    // 4. Thermal Grounding scales incoming ailment buildup down to 70%.
    step(
      sim,
      actions({
        commands: [{ type: 'apply_ailment', ailment: 'burn', amount: 100 }],
      }),
    );
    const ailments = summarizeAilments(sim);
    expect(ailments.burn.active).toBe(false);
    expect(ailments.burn.buildup).toBeCloseTo(100 * PASSIVE_DEFS.thermal_grounding.buildupMult, 4);
  });

  test('replays combined active skills and survival passives deterministically across identical seeds', () => {
    const runScenario = (seed: number) => {
      const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
      try {
        const i = must(sim.world.get(Inventory));
        const gloves = generateItem(sim.rng.loot, i, { tier: 2, level: 1, kind: 'gloves' });
        gloves.grantedSkills = ['arc_discharge'];
        const boots = generateItem(sim.rng.loot, i, { tier: 2, level: 1, kind: 'boots' });
        boots.grantedSkills = ['hydraulic_surge'];
        const chest = generateItem(sim.rng.loot, i, { tier: 2, level: 1, kind: 'chest' });
        chest.effects = ['reactive_carapace' as never, 'emergency_capacitor' as never];
        i.equipped.gloves = gloves;
        i.equipped.boots = boots;
        i.equipped.chest = chest;

        const pe = must(sim.player);
        const pos = must(pe.get(Position));
        spawnEnemy(sim, 'enforcer', pos.x + 1.8, pos.z, { pack: 10, elite: false, level: 4, awake: true });
        spawnEnemy(sim, 'runner', pos.x, pos.z + 2.2, { pack: 10, elite: false, level: 4, awake: true });

        const eventLog: string[] = [];
        const passivesUnlocked: SurvivalPassiveId[] = ['reactive_carapace', 'emergency_capacitor'];
        recomputePassiveUnlocks(getPassiveSkillsState(sim), { explicit: passivesUnlocked });

        for (let t = 0; t < 240; t++) {
          const a: Actions = noActions();
          a.aimX = pos.x + 2;
          a.aimZ = pos.z + 1;
          if (t === 5) a.skill1 = true;
          if (t === 40) a.skill2 = true;
          if (t === 80) a.dodge = true;
          if (t === 120) a.attack = true;
          step(sim, a);
          for (const ev of sim.events) {
            eventLog.push(ev.type);
          }
        }

        return {
          summary: summarize(sim),
          loadout: structuredClone(getSkillLoadout(sim)),
          passives: structuredClone(getPassiveSkillsState(sim)),
          eventLog,
        };
      } finally {
        destroySim(sim);
      }
    };

    const first = runScenario(42);
    const second = runScenario(42);
    expect(second).toEqual(first);
  });
});
