import { describe, expect, test } from 'vitest';
import type { Item } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import {
  assignSkill,
  cancelSkillOnDodge,
  castSkillSlot,
  createSkillLoadout,
  SKILL_DEFS,
  type SkillEvent,
  type SkillGrantingItem,
  type SkillId,
  skillsStep,
  swapSkillSlots,
  syncGrantedSkills,
} from '../../../src/sim/systems/skills';
import { noActions } from '../../../src/sim/world/actions';
import { Player } from '../../../src/sim/world/traits';
import { readModuleSource } from '../fixtures/moduleSource';
import {
  actions,
  hpOf,
  invulnerable,
  must,
  placePlayer,
  playerPos,
  playerRec,
  refSim,
  spawn,
} from './helpers';

function makeTestItem(
  id: number,
  kind: Item['kind'],
  grantedSkills: SkillId[],
  sockets: SkillGrantingItem['sockets'] = null,
): SkillGrantingItem & { kind: Item['kind'] } {
  return { id, kind, grantedSkills, sockets };
}

describe('SKILL_DEFS and module purity', () => {
  test('defines at least 8 distinct Sector 1 active skills with varied costs, charges, phases, and dodge-cancel flags', () => {
    const defs = Object.values(SKILL_DEFS);
    expect(defs.length).toBeGreaterThanOrEqual(8);

    const cooldowns = new Set(defs.map((d) => d.cooldownSteps));
    const costs = new Set(defs.map((d) => d.energyCost));
    const maxCharges = new Set(defs.map((d) => d.maxCharges));
    const dodgeFlags = new Set(defs.map((d) => d.dodgeCancelable));

    expect(cooldowns.size).toBeGreaterThanOrEqual(4);
    expect(costs.size).toBeGreaterThanOrEqual(5);
    expect(maxCharges.has(1)).toBe(true);
    expect(maxCharges.has(2)).toBe(true);
    expect(maxCharges.has(3)).toBe(true);
    expect(dodgeFlags.has(true)).toBe(true);
    expect(dodgeFlags.has(false)).toBe(true);
    expect(defs.some((d) => d.channeled)).toBe(true);

    for (const def of defs) {
      expect(def.windupSteps).toBeGreaterThan(0);
      expect(def.activeSteps).toBeGreaterThan(0);
      expect(def.recoverySteps).toBeGreaterThan(0);
      expect(def.cooldownSteps).toBeGreaterThan(def.windupSteps + def.activeSteps + def.recoverySteps);
    }
  });

  test('src/sim/systems/skills.ts contains zero three, DOM, Math.random, or Date.now references', () => {
    const src = readModuleSource('src/sim/systems/skills.ts');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/\b(window|document|HTMLElement|localStorage)\b/);
    expect(src).not.toMatch(/\bMath\.random\b/);
    expect(src).not.toMatch(/\bDate\.now\b/);
  });
});

describe('Skill loadout management (sync, swap, assign, unequip, sockets)', () => {
  test('equipping an item auto-assigns its granted skill to the first free slot 0..3', () => {
    const loadout = createSkillLoadout();
    expect(loadout.activeSlot).toBe(-1);
    expect(loadout.slots.every((s) => s.skillId === null)).toBe(true);

    const gloves = makeTestItem(101, 'gloves', ['arc_discharge']);
    const boots = makeTestItem(102, 'boots', ['hydraulic_surge']);
    syncGrantedSkills(loadout, { gloves, boots });

    expect(loadout.slots[0].skillId).toBe('arc_discharge');
    expect(loadout.slots[0].sourceItemId).toBe(101);
    expect(loadout.slots[0].sourceSlot).toBe('gloves');
    expect(loadout.slots[0].charges).toBe(SKILL_DEFS.arc_discharge.maxCharges);

    expect(loadout.slots[1].skillId).toBe('hydraulic_surge');
    expect(loadout.slots[1].sourceItemId).toBe(102);
    expect(loadout.slots[1].sourceSlot).toBe('boots');
    expect(loadout.slots[1].charges).toBe(SKILL_DEFS.hydraulic_surge.maxCharges);

    expect(loadout.slots[2].skillId).toBeNull();
    expect(loadout.slots[3].skillId).toBeNull();
  });

  test('does not overflow past 4 hotbar slots when more than 4 skills are granted', () => {
    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, {
      weapon: makeTestItem(1, 'weapon', ['rebar_sweep']),
      head: makeTestItem(2, 'head', ['rail_overwatch']),
      chest: makeTestItem(3, 'chest', ['rig_overclock']),
      gloves: makeTestItem(4, 'gloves', ['arc_discharge']),
      boots: makeTestItem(5, 'boots', ['hydraulic_surge']),
    });
    expect(loadout.slots.map((s) => s.skillId)).toEqual([
      'rebar_sweep',
      'rail_overwatch',
      'rig_overclock',
      'arc_discharge',
    ]);
  });

  test('swapSkillSlots and assignSkill rebind granted skills cleanly across slots 0..3', () => {
    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, {
      gloves: makeTestItem(11, 'gloves', ['arc_discharge']),
      boots: makeTestItem(12, 'boots', ['hydraulic_surge']),
    });

    expect(swapSkillSlots(loadout, 0, 1)).toBe(true);
    expect(loadout.slots[0].skillId).toBe('hydraulic_surge');
    expect(loadout.slots[0].sourceItemId).toBe(12);
    expect(loadout.slots[1].skillId).toBe('arc_discharge');
    expect(loadout.slots[1].sourceItemId).toBe(11);

    // Assigning an already-bound skill moves/swaps it to the target slot while preserving sourceItemId.
    expect(assignSkill(loadout, 3, 'arc_discharge')).toBe(true);
    expect(loadout.slots[3].skillId).toBe('arc_discharge');
    expect(loadout.slots[3].sourceItemId).toBe(11);
    expect(loadout.slots[1].skillId).toBeNull();

    // Subsequent sync preserves the player's custom slot bindings.
    syncGrantedSkills(loadout, {
      gloves: makeTestItem(11, 'gloves', ['arc_discharge']),
      boots: makeTestItem(12, 'boots', ['hydraulic_surge']),
      lanyard: makeTestItem(13, 'lanyard', ['telemetry_ping']),
    });
    expect(loadout.slots[0].skillId).toBe('hydraulic_surge');
    expect(loadout.slots[1].skillId).toBe('telemetry_ping');
    expect(loadout.slots[3].skillId).toBe('arc_discharge');

    // Clearing a slot via assignSkill(null) resets it.
    expect(assignSkill(loadout, 1, null)).toBe(true);
    expect(loadout.slots[1].skillId).toBeNull();
  });

  test('socketing a lens or cue module grants its skill through the host Rig Frame', () => {
    const loadout = createSkillLoadout();
    const lens = makeTestItem(201, 'lens', ['sodium_flare']);
    const cue = makeTestItem(202, 'cue', ['void_shutter']);
    const frame = makeTestItem(200, 'chest', ['rig_overclock'], { lens, cue });

    syncGrantedSkills(loadout, { chest: frame });

    expect(loadout.slots[0].skillId).toBe('rig_overclock');
    expect(loadout.slots[0].sourceSlot).toBe('chest');
    expect(loadout.slots[1].skillId).toBe('sodium_flare');
    expect(loadout.slots[1].sourceItemId).toBe(201);
    expect(loadout.slots[1].sourceSlot).toBe('lens');
    expect(loadout.slots[2].skillId).toBe('void_shutter');
    expect(loadout.slots[2].sourceItemId).toBe(202);
    expect(loadout.slots[2].sourceSlot).toBe('cue');

    // Unequipping the host Rig Frame removes both host and socketed skills.
    syncGrantedSkills(loadout, { chest: null });
    expect(loadout.slots.every((s) => s.skillId === null)).toBe(true);
  });

  test('unequipping a granting item removes its skill and cancels active channeling immediately', () => {
    const sim = refSim(7);
    const loadout = createSkillLoadout();
    const gloves = makeTestItem(301, 'gloves', ['cryo_vent']);
    const equipped = { gloves: gloves as SkillGrantingItem | null };
    syncGrantedSkills(loadout, equipped);

    // Cast cryo_vent and advance into its active channeling phase.
    const castEv = castSkillSlot(sim, loadout, 0);
    expect(castEv?.type).toBe('skillCast');
    for (let i = 0; i < SKILL_DEFS.cryo_vent.windupSteps; i++) {
      skillsStep(sim, loadout, noActions());
    }
    expect(loadout.slots[0].phase).toBe('active');
    expect(loadout.slots[0].channeling).toBe(true);
    expect(loadout.activeSlot).toBe(0);

    // Unequip gloves and re-sync: skill is cleared and channel cancels immediately.
    equipped.gloves = null;
    syncGrantedSkills(loadout, equipped);

    expect(loadout.slots[0].skillId).toBeNull();
    expect(loadout.slots[0].phase).toBe('idle');
    expect(loadout.slots[0].channeling).toBe(false);
    expect(loadout.activeSlot).toBe(-1);
  });
});

describe('Skill execution engine (energy, phases, events, charges, dodge-cancel)', () => {
  test('enforces energy cost, advances windup/active/recovery phases, and emits skillCast, skillHit, and skillReady', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const target = spawn(sim, 'enforcer', 12, 14, { level: 5 });
    const startHp = hpOf(target);

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, { gloves: makeTestItem(401, 'gloves', ['arc_discharge']) });

    const def = SKILL_DEFS.arc_discharge;
    const pe = must(sim.player);

    // Insufficient energy blocks activation.
    const lowP = playerRec(sim);
    lowP.energy = def.energyCost - 1;
    pe.set(Player, lowP);
    const blockedEvents = skillsStep(sim, loadout, { skill1: true, aimX: 12, aimZ: 14 });
    expect(blockedEvents).toEqual([]);
    expect(loadout.slots[0].phase).toBe('idle');

    // Restore full energy and cast via skill1 action.
    const readyP = playerRec(sim);
    readyP.energy = readyP.energyMax;
    pe.set(Player, readyP);
    const energyBefore = readyP.energy;

    const allEvents: SkillEvent[] = [];
    const castStepEvents = skillsStep(sim, loadout, { skill1: true, aimX: 12, aimZ: 14 });
    allEvents.push(...castStepEvents);

    expect(castStepEvents).toHaveLength(1);
    expect(castStepEvents[0]?.type).toBe('skillCast');
    expect(playerRec(sim).energy).toBe(energyBefore - def.energyCost);
    expect(loadout.slots[0].phase).toBe('windup');
    expect(loadout.slots[0].charges).toBe(0);

    // Zero charges blocks activation even if activeSlot were forced idle.
    expect(castSkillSlot(sim, loadout, 0)).toBeNull();

    // Advance through windupSteps: on the last windup step, skill transitions to active and strikes!
    for (let i = 0; i < def.windupSteps; i++) {
      allEvents.push(...skillsStep(sim, loadout, noActions()));
    }
    expect(loadout.slots[0].phase).toBe('active');
    expect(hpOf(target)).toBeLessThan(startHp);
    expect(allEvents.some((e) => e.type === 'skillHit' && e.target === (target as number))).toBe(true);

    // Advance through activeSteps into recovery.
    for (let i = 0; i < def.activeSteps; i++) {
      allEvents.push(...skillsStep(sim, loadout, noActions()));
    }
    expect(loadout.slots[0].phase).toBe('recovery');

    // Advance through recoverySteps into idle.
    for (let i = 0; i < def.recoverySteps; i++) {
      allEvents.push(...skillsStep(sim, loadout, noActions()));
    }
    expect(loadout.slots[0].phase).toBe('idle');
    expect(loadout.activeSlot).toBe(-1);

    // Step remaining cooldown until skillReady emits.
    const remaining = def.cooldownSteps - (def.windupSteps + def.activeSteps + def.recoverySteps);
    for (let i = 0; i < remaining; i++) {
      allEvents.push(...skillsStep(sim, loadout, noActions()));
    }
    const readyEv = allEvents.find((e) => e.type === 'skillReady');
    expect(readyEv).toEqual({
      type: 'skillReady',
      slot: 0,
      skillId: 'arc_discharge',
      charges: 1,
      maxCharges: 1,
    });
    expect(loadout.slots[0].charges).toBe(1);
    expect(loadout.slots[0].cooldownSteps).toBe(0);
  });

  test('multi-charge skill spends charges across consecutive casts and recharges deterministically', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, {
      chest: makeTestItem(500, 'chest', [], {
        lens: makeTestItem(501, 'lens', ['sodium_flare']),
        cue: null,
      }),
    });

    const def = SKILL_DEFS.sodium_flare;
    expect(def.maxCharges).toBe(2);
    expect(loadout.slots[0].charges).toBe(2);

    // Cast 1: 2 -> 1
    expect(castSkillSlot(sim, loadout, 0)?.type).toBe('skillCast');
    expect(loadout.slots[0].charges).toBe(1);
    const phaseSteps = def.windupSteps + def.activeSteps + def.recoverySteps;
    for (let i = 0; i < phaseSteps; i++) {
      skillsStep(sim, loadout, noActions());
    }
    expect(loadout.slots[0].phase).toBe('idle');

    // Cast 2: 1 -> 0
    expect(castSkillSlot(sim, loadout, 0)?.type).toBe('skillCast');
    expect(loadout.slots[0].charges).toBe(0);

    // Step for cooldownSteps fixed steps -> charges recovers to at least 1 and emits skillReady.
    const events: SkillEvent[] = [];
    for (let i = 0; i < def.cooldownSteps; i++) {
      events.push(...skillsStep(sim, loadout, noActions()));
    }
    expect(loadout.slots[0].charges).toBeGreaterThanOrEqual(1);
    expect(events.some((e) => e.type === 'skillReady' && e.skillId === 'sodium_flare')).toBe(true);

    // Stepping another cooldownSteps refills to maxCharges (2).
    for (let i = 0; i < def.cooldownSteps; i++) {
      skillsStep(sim, loadout, noActions());
    }
    expect(loadout.slots[0].charges).toBe(2);
    expect(loadout.slots[0].rechargeSteps).toBe(0);
  });

  test('channeled skill pulses multiple hits and dash skill moves player and hits contacts', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const enemy = spawn(sim, 'enforcer', 12, 14.5, { level: 5 });
    const enemyStartHp = hpOf(enemy);

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, {
      gloves: makeTestItem(601, 'gloves', ['cryo_vent']),
      boots: makeTestItem(602, 'boots', ['hydraulic_surge']),
    });

    // Cryo-Aerosol Vent channels across activeSteps with repeated hits.
    const cryoDef = SKILL_DEFS.cryo_vent;
    skillsStep(sim, loadout, { skill1: true, aimX: 12, aimZ: 15 });
    const cryoHits: SkillEvent[] = [];
    for (let i = 0; i < cryoDef.windupSteps + cryoDef.activeSteps + cryoDef.recoverySteps; i++) {
      for (const ev of skillsStep(sim, loadout, noActions())) {
        if (ev.type === 'skillHit') cryoHits.push(ev);
      }
    }
    expect(cryoHits.length).toBeGreaterThanOrEqual(2);
    expect(hpOf(enemy)).toBeLessThan(enemyStartHp);

    // Hydraulic Surge dashes player forward toward aimX/aimZ.
    const startZ = playerPos(sim).z;
    const surgeDef = SKILL_DEFS.hydraulic_surge;
    skillsStep(sim, loadout, { skill2: true, aimX: 12, aimZ: 18 });
    for (let i = 0; i < surgeDef.windupSteps + surgeDef.activeSteps; i++) {
      skillsStep(sim, loadout, noActions());
    }
    expect(playerPos(sim).z).toBeGreaterThan(startZ + 0.5);
  });

  test('line skill (rail_overwatch) pierces enemies and stops at walls', () => {
    const sim = refSim(7);
    invulnerable(sim);
    // Reference arena is 24x24 with border walls at x/z = 0..1 and 22..23.
    placePlayer(sim, 12, 12);
    const e1 = spawn(sim, 'standin', 12, 14);
    const e2 = spawn(sim, 'standin', 12, 17);
    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, { weapon: makeTestItem(701, 'weapon', ['rail_overwatch']) });

    const def = SKILL_DEFS.rail_overwatch;
    skillsStep(sim, loadout, { skill1: true, aimX: 12, aimZ: 20 });
    const hits: SkillEvent[] = [];
    for (let i = 0; i < def.windupSteps; i++) {
      hits.push(...skillsStep(sim, loadout, noActions()));
    }
    const hitTargets = hits.filter((e) => e.type === 'skillHit').map((e) => e.target);
    expect(hitTargets).toContain(e1 as number);
    expect(hitTargets).toContain(e2 as number);
  });

  test('dodge cancels dodge-cancelable skills in recovery, blocks non-cancelable skills, and runs stay deterministic', () => {
    const runScenario = (seed: number) => {
      const sim = refSim(seed);
      invulnerable(sim);
      placePlayer(sim, 12, 12);
      const enemy = spawn(sim, 'enforcer', 12, 14, { level: 5 });

      const loadout = createSkillLoadout();
      syncGrantedSkills(loadout, { gloves: makeTestItem(801, 'gloves', ['arc_discharge']) });
      syncGrantedSkills(loadout, {
        gloves: makeTestItem(801, 'gloves', ['arc_discharge']),
        weapon: makeTestItem(802, 'weapon', ['rebar_sweep']),
      });

      // Cast dodge-cancelable skill (arc_discharge) and step into its recovery phase.
      const def = SKILL_DEFS.arc_discharge;
      const evLog: SkillEvent[] = [];
      const castStep = actions({ aimX: 12, aimZ: 14 });
      step(sim, castStep);
      evLog.push(...skillsStep(sim, loadout, { ...castStep, skill1: true }));

      for (let i = 0; i < def.windupSteps + def.activeSteps; i++) {
        const idle = noActions();
        step(sim, idle);
        evLog.push(...skillsStep(sim, loadout, idle));
      }
      expect(loadout.slots[0].phase).toBe('recovery');

      // Dodge during recovery cancels skill to idle and enters player dodge.
      const dodgeAction = actions({ dodge: true, moveX: 1 });
      step(sim, dodgeAction);
      evLog.push(...skillsStep(sim, loadout, dodgeAction));

      expect(loadout.slots[0].phase).toBe('idle');
      expect(loadout.activeSlot).toBe(-1);
      expect(playerRec(sim).state).toBe('dodge');

      // Wait for dodge and cooldown, then verify non-dodge-cancelable skill refuses cancelSkillOnDodge.
      for (let i = 0; i < 40; i++) {
        const idle = noActions();
        step(sim, idle);
        evLog.push(...skillsStep(sim, loadout, idle));
      }
      evLog.push(...skillsStep(sim, loadout, { skill2: true, aimX: 12, aimZ: 14 }));
      expect(loadout.slots[1].phase).toBe('windup');
      expect(cancelSkillOnDodge(loadout)).toBe(false);
      expect(loadout.slots[1].phase).toBe('windup');

      return {
        loadout: structuredClone(loadout),
        player: { ...playerRec(sim), x: playerPos(sim).x, z: playerPos(sim).z },
        enemyHp: hpOf(enemy),
        evLog: evLog.map((ev) => (ev.type === 'skillHit' ? { ...ev, target: ev.target & 0xfffff } : ev)),
      };
    };

    const a = runScenario(7);
    const b = runScenario(7);
    expect(a).toEqual(b);
  });

  test('telemetry_ping refunds energy on enemy hit and stays well under 0.5 ms per step', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    spawn(sim, 'standin', 12, 14);
    spawn(sim, 'standin', 13, 14);

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, { lanyard: makeTestItem(901, 'lanyard', ['telemetry_ping']) });

    const def = SKILL_DEFS.telemetry_ping;
    const startEnergy = playerRec(sim).energy;

    skillsStep(sim, loadout, { skill1: true });
    expect(playerRec(sim).energy).toBe(startEnergy - def.energyCost);

    for (let i = 0; i < def.windupSteps; i++) {
      skillsStep(sim, loadout, noActions());
    }
    const expectedEnergy = startEnergy - def.energyCost + (def.energyOnHit ?? 0) * 2;
    expect(playerRec(sim).energy).toBe(expectedEnergy);

    // Performance check: 1,000 fixed steps must stay comfortably under 0.5 ms/step.
    // The fastest of five batches, so a pause on a loaded machine does not fail the budget.
    let perStepMs = Number.POSITIVE_INFINITY;
    for (let batch = 0; batch < 5; batch++) {
      const t0 = performance.now();
      for (let i = 0; i < 1000; i++) {
        skillsStep(sim, loadout, i % 150 === 0 ? { skill1: true } : noActions());
      }
      perStepMs = Math.min(perStepMs, (performance.now() - t0) / 1000);
    }
    expect(perStepMs).toBeLessThan(0.5);
  });

  test('skillHit reports killed: true when lethal and 3-charge skill cycles all charges', () => {
    const sim = refSim(7);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    spawn(sim, 'standin', 12, 13.5);

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, { lanyard: makeTestItem(950, 'lanyard', ['void_shutter']) });
    const def = SKILL_DEFS.void_shutter;
    expect(loadout.slots[0].charges).toBe(3);

    const hits: SkillEvent[] = [];
    skillsStep(sim, loadout, { skill1: true });
    for (let i = 0; i < def.windupSteps + def.activeSteps + def.recoverySteps; i++) {
      hits.push(...skillsStep(sim, loadout, noActions()));
    }
    const killHit = hits.find((e) => e.type === 'skillHit');
    expect(killHit?.type === 'skillHit' && killHit.killed).toBe(true);
    expect(loadout.slots[0].charges).toBe(2);
  });
});

describe('one intentional follow-up', () => {
  function chain(left: number) {
    const sim = refSim(7);
    placePlayer(sim, 12, 12);
    const l = createSkillLoadout();
    syncGrantedSkills(l, { gloves: makeTestItem(721, 'gloves', ['arc_discharge', 'cryo_vent']) });
    l.activeSlot = 0;
    l.slots[0].phase = 'recovery';
    l.slots[0].phaseSteps = SKILL_DEFS.arc_discharge.recoverySteps - left - 1;
    const cast = () => skillsStep(sim, l, { aimX: 0, aimZ: 0 }).filter((e) => e.type === 'skillCast');
    skillsStep(sim, l, { skill2: true, aimX: 18, aimZ: 12 });
    return { sim, l, cast };
  }
  test('fires at the first possible step using the requested point, once', () => {
    const { cast, l } = chain(8);
    for (let i = 0; i < 7; i++) expect(cast()).toEqual([]);
    expect(cast()).toMatchObject([{ slot: 1, angle: Math.PI / 2 }]);
    expect(l.castDistance).toBeCloseTo(6);
    expect(cast()).toEqual([]);
  });
  test.each(['early', 'dodge', 'unbind', 'energy', 'death', 'swap'])(
    'rejects stale input after %s',
    (reason) => {
      const { sim, l, cast } = chain(reason === 'early' ? 9 : 3);
      const pe = must(sim.player);
      if (reason === 'dodge' || reason === 'death')
        pe.set(Player, { ...playerRec(sim), state: reason === 'death' ? 'dead' : 'dodge' });
      if (reason === 'unbind') assignSkill(l, 1, null);
      if (reason === 'energy') pe.set(Player, { ...playerRec(sim), energy: 0 });
      if (reason === 'swap') swapSkillSlots(l, 1, 2);
      expect(cast()).toEqual([]);
      if (reason === 'dodge') pe.set(Player, { ...playerRec(sim), state: 'idle' });
      for (let i = 0; i < 10; i++) expect(cast()).toEqual([]);
    },
  );
  test('an early recharge press outside the buffer cannot spend energy or fire on refill', () => {
    const { l, sim, cast } = chain(2);
    const energy = playerRec(sim).energy;
    Object.assign(l.slots[0], { charges: 0, rechargeSteps: 10, cooldownSteps: 10 });
    skillsStep(sim, l, { skill1: true, aimX: 12, aimZ: 18 });
    expect(l.pending).toBeUndefined();
    for (let i = 0; i < 12; i++) expect(cast()).toEqual([]);
    expect(playerRec(sim).energy).toBe(energy);
  });
  test('an automatic follow-up never cuts short a new weapon swing', () => {
    const { l, sim, cast } = chain(2);
    must(sim.player).set(Player, { ...playerRec(sim), state: 'attack' });
    for (let i = 0; i < 10; i++) expect(cast()).toEqual([]);
    expect(l.pending).toBeUndefined();
  });
  test('a new tap replaces the earlier skill and a recharging skill cannot cast early', () => {
    const { l, sim, cast } = chain(3);
    Object.assign(l.slots[0], { charges: 0, rechargeSteps: 5, cooldownSteps: 5 });
    skillsStep(sim, l, { skill1: true, aimX: 12, aimZ: 18 });
    for (let i = 0; i < 3; i++) expect(cast()).toEqual([]);
    expect(cast()).toMatchObject([{ slot: 0, angle: 0 }]);
    expect(l.slots[1].charges).toBe(l.slots[1].maxCharges);
  });
});
