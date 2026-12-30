import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { ACT2_AFFIX_DEFS, ACT2_ENEMY_ROSTER, sectorEcology, TURRET_STATS } from '../../../src/sim/enemies';
import {
  createReplayRecorder,
  parseReplay,
  replayHeaderFromSim,
  runReplay,
  serializeReplay,
} from '../../../src/sim/replay';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import {
  AILMENT_DEFS,
  ailmentStep,
  applyAilmentBuildup,
  getAilmentState,
  summarizeAilments,
} from '../../../src/sim/systems/ailments';
import { getEnemyLiveState, setEnemyLiveState, wakePack } from '../../../src/sim/systems/combat';
import { captureDamage } from '../../../src/sim/systems/damageHistory';
import { initializeLiveEnemies, syncSector2LiveMeta } from '../../../src/sim/systems/enemies/initialize';
import { separate, separationFor } from '../../../src/sim/systems/enemies/separation';
import { setSpecies } from '../../../src/sim/systems/enemies/species';
import { enemyStep } from '../../../src/sim/systems/enemies/step';
import { enterFinale, finaleActions, finaleRuntime, finaleSay } from '../../../src/sim/systems/finaleRuntime';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardState';
import {
  deployLateZone,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
} from '../../../src/sim/systems/flow';
import { projectileStep } from '../../../src/sim/systems/projectiles';
import { grantXp, maxHpFor, xpForLevel } from '../../../src/sim/systems/rating';
import { tradeoffsAfterPlayer } from '../../../src/sim/systems/relics/tradeoffs';
import { assignSkill, getSkillLoadout } from '../../../src/sim/systems/skills';
import { setSupportRole } from '../../../src/sim/systems/supportRoles/state';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { addArcPylon, addSlagCanister } from '../../../src/sim/systems/trapsAndDestructibles';
import { stepFloorHazards } from '../../../src/sim/systems/worldFloorHazards';
import { ENEMY } from '../../../src/sim/tuning';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import {
  Body,
  Enemy,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import { actions, hpOf, must, placePlayer, player, playerRec, refSim, run, runState, spawn } from './helpers';

const liveSims: SimInternal[] = [];

function trackSim(opts: Parameters<typeof createSim>[0]): SimInternal {
  const sim = createSim(opts) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  while (liveSims.length > 0) {
    const sim = liveSims.pop();
    if (sim) destroySim(sim);
  }
});

describe('1. separate() clears full scratch.head when n === 0 on a smaller floor', () => {
  test('clears touched cells beyond the smaller floor cell count so returning to a larger floor never loops', () => {
    const sim = refSim(13);
    const largeNav = sim.nav;
    const scratch = separationFor(sim.world, 4);

    // Place an enemy near the far corner of the large grid so its cell index exceeds a tiny grid's cell count.
    const e1 = spawn(sim, 'standin', 18, 18, { awake: true });
    const e2 = spawn(sim, 'standin', 18.05, 18, { awake: true });
    scratch.xs[0] = 18;
    scratch.zs[0] = 18;
    scratch.rs[0] = 0.4;
    separate(sim, [e1], 1, null, scratch);

    expect(scratch.touchedCount).toBe(1);
    const farCell = scratch.touched[0] as number;
    expect(farCell).toBeGreaterThan(16);
    expect(scratch.head[farCell]).toBe(0);

    // Switch to a tiny nav grid (cells < farCell) and call separate with n === 0.
    sim.nav = { ...largeNav, w: 2, h: 2 };
    separate(sim, [], 0, null, scratch);

    expect(scratch.touchedCount).toBe(0);
    expect(scratch.head[farCell]).toBe(-1);

    // Return to the large grid and run separation with two overlapping enemies in farCell without looping.
    sim.nav = largeNav;
    scratch.xs[0] = 18;
    scratch.zs[0] = 18;
    scratch.rs[0] = 0.4;
    scratch.xs[1] = 18.05;
    scratch.zs[1] = 18;
    scratch.rs[1] = 0.4;
    separate(sim, [e1, e2], 2, null, scratch);

    const p1 = must(e1.get(Position));
    const p2 = must(e2.get(Position));
    expect(Math.hypot(p2.x - p1.x, p2.z - p1.z)).toBeGreaterThan(0.05);
  });
});

describe('2. worldFloorHazards converts cumulative trap buildup into per-event deltas', () => {
  test('two simultaneous slag canisters apply exact summed burn buildup instead of quadratic double-counting', () => {
    const sim = trackSim({ seed: 7, scene: 'foundry' });
    step(sim, noActions());
    const state = must(getWorldFloorHazardsState(sim));
    // Clear pre-existing hazards and act2 burn flags so only our two canisters act.
    state.slagCanisters.length = 0;
    state.arcPylons.length = 0;
    state.pressureVents.length = 0;
    if (sim.act2Hazards) {
      sim.act2Hazards.lastBurnBuildup = 0;
      sim.act2Hazards.overheated = false;
      sim.act2Hazards.activePoolKinds = [];
    }

    const pos = must(must(sim.player).get(Position));
    const c1 = addSlagCanister(state, {
      id: 'slag_1',
      x: pos.x + 2.5,
      z: pos.z,
      damage: 10,
      burnBuildup: 45,
      blastRadius: 3,
    });
    const c2 = addSlagCanister(state, {
      id: 'slag_2',
      x: pos.x - 2.5,
      z: pos.z,
      damage: 10,
      burnBuildup: 45,
      blastRadius: 3,
    });
    c1.fuseSteps = 1;
    c2.fuseSteps = 1;

    stepFloorHazards(sim, 1 / 60);

    const burn = summarizeAilments(sim).burn;
    expect(burn.active).toBe(false);
    expect(burn.buildup).toBeCloseTo(90, 4);
  });

  test('three simultaneous arc pylons crossing threshold apply exact per-event shock deltas', () => {
    const sim = trackSim({ seed: 7, scene: 'foundry' });
    step(sim, noActions());
    const state = must(getWorldFloorHazardsState(sim));
    state.slagCanisters.length = 0;
    state.arcPylons.length = 0;
    state.pressureVents.length = 0;

    const pos = must(must(sim.player).get(Position));
    for (let i = 0; i < 3; i++) {
      addArcPylon(state, {
        id: `pylon_${i}`,
        ax: pos.x - 1,
        az: pos.z,
        bx: pos.x + 1,
        bz: pos.z,
        shockBuildup: 60,
        damage: 1,
      });
    }

    stepFloorHazards(sim, 1 / 60);

    // 60 -> buildup 60; +60 -> 120 >= 100 triggers 1 stack & resets sim buildup to 0; +60 -> buildup 60.
    const shock = summarizeAilments(sim).shock;
    expect(shock.active).toBe(true);
    expect(shock.stacks).toBe(1);
    expect(shock.buildup).toBeCloseTo(60, 4);
  });
});

describe('3. ailmentStep shield absorption and interceptTrainingDeath continuation', () => {
  test('Burn and Poison DoT absorb through capacitorShield before HP without passive overShield nullifying DoTs', () => {
    const sim = refSim(7);
    const pe = player(sim);
    pe.set(Health, { hp: 100, max: 100 });
    const ps = getPassiveSkillsState(sim);
    ps.capacitorShield = 4;
    ps.overShield = 10;

    // 2 stacks of burn = 5.0 damage per tick -> 4 absorbed by capacitorShield, 1 to HP (overShield untouched).
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);

    const samples = captureDamage(sim);
    for (let i = 0; i < AILMENT_DEFS.burn.tickIntervalSteps; i++) ailmentStep(sim);

    expect(ps.capacitorShield).toBeCloseTo(0, 4);
    expect(ps.overShield).toBeCloseTo(10, 4);
    expect(hpOf(pe)).toBeCloseTo(99, 4);
    expect(samples).toContainEqual(
      expect.objectContaining({
        amount: 1,
        absorbed: 4,
      }),
    );

    // Poison 1 stack = 1.5 damage -> absorbed cleanly by capacitorShield without touching HP or wasting cheat-death.
    const sim2 = refSim(7);
    const pe2 = player(sim2);
    pe2.set(Health, { hp: 1, max: 100 });
    const ps2 = getPassiveSkillsState(sim2);
    ps2.unlocked.emergency_capacitor = true;
    ps2.cooldowns.emergency_capacitor = 0;
    ps2.capacitorShield = 5;
    ps2.overShield = 3;

    applyAilmentBuildup(sim2, 'poison', AILMENT_DEFS.poison.threshold);
    for (let i = 0; i < AILMENT_DEFS.poison.tickIntervalSteps; i++) ailmentStep(sim2);

    expect(ps2.capacitorShield).toBeCloseTo(3.5, 4);
    expect(ps2.overShield).toBeCloseTo(3, 4);
    expect(hpOf(pe2)).toBeCloseTo(1, 4);
    expect(ps2.cooldowns.emergency_capacitor).toBe(0);
  });

  test('interceptTrainingDeath in Proving Bay does not early-return, letting current expiry and remaining ailments advance without re-killing', () => {
    const sim = trackSim({ seed: 7, scene: 'hub' });
    const bay = must(sim.provingBay);
    const pe = must(sim.player);
    placePlayer(sim, bay.center.x, bay.center.z);
    // Tiny max HP (2) so even after restoring to max HP, a 3-stack poison tick (4.5 dmg) would kill if unguarded.
    pe.set(Health, { hp: 1, max: 2 });

    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold);
    applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold);
    applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold);
    applyAilmentBuildup(sim, 'shock', AILMENT_DEFS.shock.threshold);

    const state = getAilmentState(sim);
    state.burn.remainingSteps = 1;
    state.burn.tickTimer = 1;
    state.poison.remainingSteps = 10;
    state.poison.tickTimer = 1;
    state.shock.remainingSteps = 20;
    state.shock.tickTimer = 10;

    sim.events.length = 0;
    ailmentStep(sim);

    expect(runState(sim).flow).toBe('playing');
    expect(hpOf(pe)).toBeGreaterThanOrEqual(1);
    const safetyEvents = bay.pendingEvents.filter((ev) => ev.type === 'provingSafetyTrigger');
    expect(safetyEvents).toHaveLength(1);

    const snap = summarizeAilments(sim);
    // Burn must have expired cleanly on this tick.
    expect(snap.burn.active).toBe(false);
    expect(snap.burn.remainingSteps).toBe(0);
    expect(snap.burn.immunitySteps).toBe(AILMENT_DEFS.burn.immunitySteps);
    expect(sim.events).toContainEqual({
      type: 'ailmentExpire',
      ailment: 'burn',
      immunitySteps: AILMENT_DEFS.burn.immunitySteps,
    });
    // Poison and shock must still have advanced their timers.
    expect(snap.poison.remainingSteps).toBe(9);
    expect(snap.shock.remainingSteps).toBe(19);
  });
});

describe('4. grantXp does not refill dead player HP or energy on level-up', () => {
  test('keeps hp at 0 and energy unchanged while updating Health.max when dead', () => {
    const sim = refSim(7);
    const pe = player(sim);
    const r = runState(sim);
    sim.world.set(Run, { ...r, flow: 'dead' });
    pe.set(Player, { ...playerRec(sim), state: 'dead', energy: 12 });
    pe.set(Health, { hp: 0, max: 100 });

    const leveled = grantXp(sim, xpForLevel(1) + xpForLevel(2));
    expect(leveled).toBe(true);
    expect(runState(sim).level).toBe(3);

    const h = must(pe.get(Health));
    expect(h.max).toBe(maxHpFor(3, sim.p.stats.retention ?? 0));
    expect(h.hp).toBe(0);
    expect(playerRec(sim).energy).toBe(12);
  });
});

describe('5. finaleActions blocks attacks and skills while rt.scene === "open"', () => {
  test('strips attack and skill1..4 during open finale scene and restores them after listened', () => {
    const sim = trackSim({ seed: 7, scene: 'reference' });
    sim.god = true;
    sim.world.set(Run, { ...runState(sim), level: 30, friction: 40 });
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
    const rt = must(finaleRuntime(sim));

    finaleSay(sim, 'listen');
    expect(rt.scene).toBe('open');

    const fullAttack = actions({ attack: true, skill1: true, skill2: true, skill3: true, skill4: true });
    const filtered = finaleActions(sim, fullAttack);
    expect(filtered.attack).toBe(false);
    expect(filtered.skill1).toBe(false);
    expect(filtered.skill2).toBe(false);
    expect(filtered.skill3).toBe(false);
    expect(filtered.skill4).toBe(false);
    expect(rt.attacked).toBe(false);

    // Step with attack held while scene is open: no swing/shot/skillCast and boss HP stays full.
    const boss = must(rt.boss);
    const bossHpBefore = hpOf(boss);
    const log = run(sim, fullAttack, 5);
    expect(log.some(({ ev }) => ev.type === 'swing' || ev.type === 'shot')).toBe(false);
    expect(hpOf(boss)).toBe(bossHpBefore);

    // Closing the scene re-allows attacks.
    finaleSay(sim, 'listened');
    const afterClose = finaleActions(sim, fullAttack);
    expect(afterClose.attack).toBe(true);
    expect(afterClose.skill1).toBe(true);
  });
});

describe('6. Friction elite promotion in wakePack preserves Sector 2 HP, skips forbidden roles, syncs EnemyLiveState', () => {
  test('skips understudy bosses and all support roles when promoting on wake', () => {
    const sim = refSim(7);
    sim.world.set(Run, { ...runState(sim), friction: 10_000 });
    placePlayer(sim, 2, 2);

    const boss = spawn(sim, 'understudy', 14, 14, { pack: 81 });
    const carrier = spawn(sim, 'enforcer', 15, 14, { pack: 81 });
    const turret = spawn(sim, 'drone', 16, 14, { pack: 81 });
    const repairer = spawn(sim, 'standin', 17, 14, { pack: 81 });
    const caller = spawn(sim, 'heretic', 18, 14, { pack: 81 });
    setSupportRole(sim, carrier, 'carrier');
    setSupportRole(sim, turret, 'turret');
    setSupportRole(sim, repairer, 'repairer');
    setSupportRole(sim, caller, 'caller');

    wakePack(sim, 81);

    for (const e of [boss, carrier, turret, repairer, caller]) {
      expect(must(e.get(Enemy)).awake).toBe(true);
      expect(must(e.get(Enemy)).elite).toBe(false);
    }
  });

  test('preserves Sector 2 archetype HP and syncs EnemyLiveState role/category on promotion', () => {
    const sim = refSim(7);
    sim.world.set(Run, { ...runState(sim), level: 7, friction: 10_000 });
    placePlayer(sim, 2, 2);

    // foundry_smelter (based on 'heretic', Sector 1 hp 30 vs Sector 2 hp 88) clearly distinguishes Sector 2 HP.
    const e = spawn(sim, 'heretic', 14, 14, { pack: 82, level: 7 });
    sim.sector2EntityMeta = {
      [e as number]: {
        entity: e as number,
        zoneId: 'sodium_lightbox',
        archetypeId: 'foundry_smelter',
        isBoss: false,
        isCapstone: false,
        affixes: [],
        act2Affixes: [],
        spawnLevel: 7,
      },
    };
    initializeLiveEnemies(sim);

    const beforeMax = must(e.get(Health)).max;
    expect(beforeMax).toBeGreaterThan(100); // Sector 2 foundry_smelter at Lv7 >> Sector 1 heretic (~52)
    e.set(Health, { hp: Math.floor(beforeMax / 2), max: beforeMax });

    wakePack(sim, 82);

    expect(must(e.get(Enemy)).elite).toBe(true);
    const afterH = must(e.get(Health));
    expect(afterH.max).toBe(Math.round(beforeMax * ENEMY.eliteHp));
    expect(afterH.hp).toBe(Math.round((Math.floor(beforeMax / 2) / beforeMax) * afterH.max));

    const live = must(getEnemyLiveState(sim.world, e));
    expect(live.role).toBe('elite');
    expect(live.category).toBe('rare');
  });
});

describe('7. Enemy projectiles resolve source without requiring missed_mark', () => {
  test('enemy zap projectile attributes source for vampiric leech and affix ailments without missed_mark', () => {
    const sim = refSim(7);
    const pe = player(sim);
    const pPos = must(pe.get(Position));

    const shooter = spawn(sim, 'drone', pPos.x - 4, pPos.z, { awake: true });
    shooter.set(Health, { hp: 50, max: 100 });
    setEnemyLiveState(sim.world, shooter, {
      spawnLevel: 1,
      frozenAtSpawn: true,
      role: 'swarm',
      category: 'common',
      affixes: [],
      strippedByAntiClump: false,
      affixHpMult: 1,
      affixDamageMult: 1,
      affixSpeedMult: 1,
      affixArmorBonus: 0,
      baseHpMult: 1,
      act2Affixes: ['vampiric', 'volatile'],
    });

    const proj = sim.world.spawn(
      Projectile({ kind: 'zap', fromPlayer: false, damage: 20, ttl: 20, radius: 0.3, crit: false }),
      Position({ x: pPos.x - 0.3, z: pPos.z }),
      PrevPosition({ x: pPos.x - 0.3, z: pPos.z }),
      Velocity({ x: 30, z: 0 }),
    );
    sim.projExtra.set(proj, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: pPos.x - 0.3,
      sz: pPos.z,
      tx: pPos.x,
      tz: pPos.z,
      total: 20,
      source: shooter as number,
    });

    expect(sim.p.effects.has('missed_mark')).toBe(false);
    projectileStep(sim);

    expect(hpOf(shooter)).toBeGreaterThan(50);
    expect(summarizeAilments(sim).burn.buildup).toBeGreaterThan(0);
  });

  test('enemy canister projectile resolves source for affix procs and missed_mark dodge freeze', () => {
    // Part A: without missed_mark, canister applies thrower vampiric + thermal buildup.
    const sim = refSim(7);
    const pPos = must(player(sim).get(Position));
    const thrower = spawn(sim, 'heretic', pPos.x - 5, pPos.z, { awake: true });
    thrower.set(Health, { hp: 40, max: 100 });
    setEnemyLiveState(sim.world, thrower, {
      spawnLevel: 1,
      frozenAtSpawn: true,
      role: 'core',
      category: 'common',
      affixes: [],
      strippedByAntiClump: false,
      affixHpMult: 1,
      affixDamageMult: 1,
      affixSpeedMult: 1,
      affixArmorBonus: 0,
      baseHpMult: 1,
      act2Affixes: ['vampiric', 'volatile'],
    });

    const canister = sim.world.spawn(
      Projectile({ kind: 'canister', fromPlayer: false, damage: 20, ttl: 1, radius: 0.3, crit: false }),
      Position({ x: pPos.x, z: pPos.z }),
      PrevPosition({ x: pPos.x, z: pPos.z }),
      Velocity({ x: 0, z: 0 }),
    );
    sim.projExtra.set(canister, {
      pierce: 0,
      hits: [],
      knockback: 0.4,
      stagger: 0,
      sx: pPos.x - 5,
      sz: pPos.z,
      tx: pPos.x,
      tz: pPos.z,
      total: 10,
      source: thrower as number,
    });

    projectileStep(sim);
    expect(hpOf(thrower)).toBeGreaterThan(40);
    expect(summarizeAilments(sim).burn.buildup).toBeGreaterThan(0);

    // Part B: with missed_mark + iframes, dodging a canister freezes the thrower.
    const simDodge = refSim(7);
    simDodge.p.effects.add('missed_mark');
    const dpPos = must(player(simDodge).get(Position));
    player(simDodge).set(Player, { ...playerRec(simDodge), iframes: 5, state: 'dodge' });
    const thrower2 = spawn(simDodge, 'heretic', dpPos.x - 5, dpPos.z, { awake: true });
    const canister2 = simDodge.world.spawn(
      Projectile({ kind: 'canister', fromPlayer: false, damage: 20, ttl: 1, radius: 0.3, crit: false }),
      Position({ x: dpPos.x, z: dpPos.z }),
      PrevPosition({ x: dpPos.x, z: dpPos.z }),
      Velocity({ x: 0, z: 0 }),
    );
    simDodge.projExtra.set(canister2, {
      pierce: 0,
      hits: [],
      knockback: 0.4,
      stagger: 0,
      sx: dpPos.x - 5,
      sz: dpPos.z,
      tx: dpPos.x,
      tz: dpPos.z,
      total: 10,
      source: thrower2 as number,
    });

    projectileStep(simDodge);
    expect(must(thrower2.get(Enemy)).state).toBe('frozen');
  });
});

describe('8. runReplay preserves record.zoneId and protects current.moveTo from in-place mutation', () => {
  test('replays deployed Sector 1, Sector 2, and Sector 3 zones bit-for-bit identically', () => {
    const cases = [
      {
        zoneId: 'subdeck_media',
        deploy: (s: SimInternal) =>
          deploySector1Zone(s, 'subdeck_media', { ignoreZoneLocks: true, floorIndex: 2 }),
      },
      {
        zoneId: 'ferrofluid_forge',
        deploy: (s: SimInternal) =>
          deploySector2Zone(s, 'ferrofluid_forge', { ignoreZoneLocks: true, floorIndex: 1 }),
      },
      {
        zoneId: 'bloom_gallery',
        deploy: (s: SimInternal) =>
          deploySector3Zone(s, 'bloom_gallery', { ignoreZoneLocks: true, floorIndex: 1 }),
      },
      {
        zoneId: 'white_void',
        deploy: (s: SimInternal) => deployLateZone(s, 'white_void', { ignoreZoneLocks: true }),
      },
    ] as const;

    for (const c of cases) {
      const liveSim = trackSim({ seed: 7, scene: 'hub' });
      expect(c.deploy(liveSim).ok).toBe(true);
      const header = replayHeaderFromSim(liveSim);
      expect(header.zoneId).toBe(c.zoneId);

      const recorder = createReplayRecorder(header);
      for (let i = 0; i < 20; i++) {
        const a: Actions = { ...noActions(), moveX: i < 10 ? 1 : 0, moveZ: i >= 10 ? 1 : 0 };
        recorder.record(i, a);
        step(liveSim, a);
      }

      const serialized = serializeReplay(recorder.finish(20));
      const replayed = runReplay(parseReplay(serialized), createSim, step);
      liveSims.push(replayed.sim as SimInternal);

      expect(replayed.sim.level.tilesetId).toBe(c.zoneId);
      expect(summarize(replayed.sim)).toEqual(summarize(liveSim));
    }

    // Plain scene: 'foundry' (not deployed via deploySector2Zone) also replays bit-for-bit identically.
    const plainFoundry = trackSim({ seed: 7, scene: 'foundry' });
    const foundryHeader = replayHeaderFromSim(plainFoundry);
    expect(foundryHeader.zoneId).toBeUndefined();
    const foundryRec = createReplayRecorder(foundryHeader);
    for (let i = 0; i < 10; i++) {
      const a: Actions = { ...noActions(), moveX: 1 };
      foundryRec.record(i, a);
      step(plainFoundry, a);
    }
    const foundryReplayed = runReplay(parseReplay(serializeReplay(foundryRec.finish(10))), createSim, step);
    liveSims.push(foundryReplayed.sim as SimInternal);
    expect(summarize(foundryReplayed.sim)).toEqual(summarize(plainFoundry));
  });

  test('does not let stepFn mutating actions.moveTo = null corrupt delta-compressed playback', () => {
    const observed: Array<Actions['moveTo']> = [];
    const liveSim = trackSim({ seed: 7, scene: 'reference' });
    const start = must(must(liveSim.player).get(Position));

    // Caller passes the same moveTo target on consecutive steps; clickDirection clears a.moveTo = null on step 0
    // because the player is already at start, then on step 1 a move command or held input reuses the delta frame.
    const recorder = createReplayRecorder(replayHeaderFromSim(liveSim));
    const goal = { x: start.x, z: start.z };
    for (let i = 0; i < 4; i++) {
      const a: Actions = { ...noActions(), moveTo: { ...goal } };
      recorder.record(i, a);
      step(liveSim, a);
    }
    const record = recorder.finish(4);
    expect(record.frames).toHaveLength(1);

    const replayed = runReplay(record, createSim, (sim, a) => {
      observed.push(a.moveTo ? { ...a.moveTo } : null);
      step(sim, a);
    });
    liveSims.push(replayed.sim as SimInternal);

    expect(observed).toEqual([goal, goal, goal, goal]);
  });
});

describe('9. feedback_loop multi-slot lasting tracking & negative_space skips fixed turrets', () => {
  test('feedback_loop preserves lasting rail_lock tracking when another skill is cast before impact', () => {
    const runTrial = (withRelic: boolean) => {
      const sim = refSim(7);
      if (withRelic) sim.p.effects.add('feedback_loop');
      const pe = player(sim);
      pe.set(Player, { ...playerRec(sim), energy: 100 });

      const loadout = getSkillLoadout(sim);
      expect(assignSkill(loadout, 0, 'rail_lock')).toBe(true);
      expect(assignSkill(loadout, 1, 'sodium_flare')).toBe(true);
      loadout.slots[0].charges = loadout.slots[0].maxCharges;
      loadout.slots[0].rechargeSteps = loadout.slots[0].cooldownSteps = 0;
      loadout.slots[1].charges = loadout.slots[1].maxCharges;
      loadout.slots[1].rechargeSteps = loadout.slots[1].cooldownSteps = 0;

      // Four stationary enemies at the rail_lock target 5.5m away (out of sodium_flare's 4m radial reach).
      placePlayer(sim, 12, 12);
      const p2 = must(pe.get(Position));
      const targetX = p2.x + 5.5;
      const targetZ = p2.z;
      for (let i = 0; i < 4; i++) {
        const e = spawn(sim, 'enforcer', targetX + (i - 1.5) * 0.4, targetZ, { pack: 91 + i, awake: false });
        e.set(Health, { hp: 1e6, max: 1e6 });
      }

      // Cast slot 0 (rail_lock, lasts 45 steps), then 15 steps later cast slot 1 (sodium_flare).
      const log = [
        ...run(sim, actions({ skill1: true, aimX: targetX, aimZ: targetZ }), 1),
        ...run(sim, actions({ aimX: targetX, aimZ: targetZ }), 15),
        ...run(sim, actions({ skill2: true, aimX: p2.x - 2, aimZ: p2.z }), 1),
        ...run(sim, actions(), 45),
      ];
      return {
        recharge: getSkillLoadout(sim).slots[0].rechargeSteps,
        procs: log.filter(({ ev }) => ev.type === 'relic' && ev.effect === 'feedback_loop').length,
      };
    };

    const without = runTrial(false);
    const withRelic = runTrial(true);
    expect(without.procs).toBe(0);
    expect(withRelic.procs).toBe(1);
    expect(withRelic.recharge).toBeLessThan(without.recharge * 0.7);
  });

  test('negative_space pulls normal enemies but never pulls fixed turrets', () => {
    const sim = refSim(7);
    sim.p.effects.add('negative_space');
    const pe = player(sim);
    const pos = must(pe.get(Position));
    pe.set(Player, { ...playerRec(sim), energy: 100 });

    const normal = spawn(sim, 'standin', pos.x + 3.5, pos.z, { pack: 95, awake: true });
    const turret = spawn(sim, 'drone', pos.x - 3.5, pos.z, { pack: 96, awake: true });
    setSupportRole(sim, turret, 'turret');

    const normalBefore = { ...must(normal.get(Position)) };
    const turretBefore = { ...must(turret.get(Position)) };

    const swing = { type: 'swing', weapon: 'rebar_halberd', combo: 1, x: pos.x, z: pos.z, angle: 0 } as const;
    // The third strike of a row pulls. Only the relic step runs, before enemyStep/holdPosts.
    for (let i = 0; i < 3; i++) {
      sim.events.length = 0;
      (sim.events as unknown[]).push({ ...swing, entity: pe as number });
      tradeoffsAfterPlayer(sim);
    }

    const normalAfter = must(normal.get(Position));
    const turretAfter = must(turret.get(Position));
    expect(Math.hypot(normalAfter.x - normalBefore.x, normalAfter.z - normalBefore.z)).toBeGreaterThan(1.5);
    expect(turretAfter.x).toBe(turretBefore.x);
    expect(turretAfter.z).toBe(turretBefore.z);
  });
});

describe('10. syncSector2LiveMeta initializes numeric 0 shieldPool and ferroArmor without wiping damaged shields', () => {
  test('applies maxShieldPool/shieldPool and ferroArmor when initial live state has 0, while preserving broken shieldPool', () => {
    const sim = refSim(7);
    const shielded = spawn(sim, 'enforcer', 14, 14, { level: 7 });
    const hound = spawn(sim, 'runner', 16, 14, { level: 7 });

    // Initialize BEFORE sector2EntityMeta is attached so live state has numeric 0s.
    initializeLiveEnemies(sim);
    const shieldedBefore = must(getEnemyLiveState(sim.world, shielded));
    const houndBefore = must(getEnemyLiveState(sim.world, hound));
    expect(shieldedBefore.maxShieldPool).toBe(0);
    expect(shieldedBefore.shieldPool).toBe(0);
    expect(houndBefore.ferroArmor).toBe(0);

    sim.sector2EntityMeta = {
      [shielded as number]: {
        entity: shielded as number,
        zoneId: 'sodium_lightbox',
        archetypeId: 'slag_brute',
        isBoss: false,
        isCapstone: false,
        affixes: [],
        act2Affixes: ['shielded'],
        spawnLevel: 7,
      },
      [hound as number]: {
        entity: hound as number,
        zoneId: 'ferrofluid_forge',
        archetypeId: 'ferrofluid_hound',
        isBoss: false,
        isCapstone: false,
        affixes: [],
        act2Affixes: [],
        spawnLevel: 7,
      },
    };

    const shieldedAfter = syncSector2LiveMeta(sim, shielded, shieldedBefore);
    const expectedShield = Math.round(must(shielded.get(Health)).max * ACT2_AFFIX_DEFS.shielded.shieldRatio);
    expect(expectedShield).toBeGreaterThan(0);
    expect(shieldedAfter.maxShieldPool).toBe(expectedShield);
    expect(shieldedAfter.shieldPool).toBe(expectedShield);

    const houndAfter = syncSector2LiveMeta(sim, hound, houndBefore);
    const expectedFerro =
      ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
        ? ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.ferroArmorMax
        : 0;
    expect(expectedFerro).toBeGreaterThan(0);
    expect(houndAfter.ferroArmor).toBe(expectedFerro);

    // Already-damaged shield (maxShieldPool > 0, shieldPool === 0) must NOT be refilled on subsequent sync.
    const damaged: typeof shieldedAfter = {
      ...shieldedAfter,
      archetypeId: 'foundry_smelter',
      shieldPool: 0,
    };
    const resynced = syncSector2LiveMeta(sim, shielded, damaged);
    expect(resynced.maxShieldPool).toBe(expectedShield);
    expect(resynced.shieldPool).toBe(0);
  });
});

describe('11. Hot-path optimization regression guards', () => {
  test('enemyStep honors setSpecies speed scaling and turret supportStats without liveEnemies entries', () => {
    const sim = refSim(7);
    const pPos = must(player(sim).get(Position));

    // Reference scene at Lv 1 intentionally leaves liveEnemies unset for non-bosses.
    const eco = sectorEcology('tenement', 7, 1);
    const fastSpecies = [...eco.swarm, ...eco.core, ...eco.heavy].find((s) => s.speedMult > 1.08);
    expect(fastSpecies).toBeDefined();
    const kind = fastSpecies?.baseKind ?? 'standin';

    const plain = spawn(sim, kind, pPos.x + 8, pPos.z - 2, { awake: true, pack: 91 });
    const fast = spawn(sim, kind, pPos.x + 8, pPos.z + 2, { awake: true, pack: 92 });
    setSpecies(sim, fast, fastSpecies?.id);

    const turret = spawn(sim, 'standin', pPos.x + 6, pPos.z, { awake: true, pack: 93 });
    setSupportRole(sim, turret, 'turret');

    const startPlainX = must(plain.get(Position)).x;
    const startFastX = must(fast.get(Position)).x;
    const startTurretPos = { ...must(turret.get(Position)) };

    for (let i = 0; i < 20; i++) enemyStep(sim);

    const plainMoved = startPlainX - must(plain.get(Position)).x;
    const fastMoved = startFastX - must(fast.get(Position)).x;
    expect(plainMoved).toBeGreaterThan(0);
    expect(fastMoved).toBeGreaterThan(plainMoved * 1.05);

    // Turret uses TURRET_STATS (speed 0) and holds its post even without liveEnemies state.
    expect(TURRET_STATS.speed).toBe(0);
    expect(must(turret.get(Position)).x).toBeCloseTo(startTurretPos.x, 3);
    expect(must(turret.get(Position)).z).toBeCloseTo(startTurretPos.z, 3);
  });

  test('projectileStep refreshes EnemyIndex after hitting a sleeping enemy that wakes & promotes its pack', () => {
    const sim = refSim(7);
    sim.world.set(Run, { ...runState(sim), level: 5, friction: 10_000 });
    const pPos = must(player(sim).get(Position));

    // Two sleeping enemies in pack 95; first shot hits `first` -> wakePack promotes `peer` (enlarging Body.radius).
    const first = spawn(sim, 'standin', pPos.x + 3, pPos.z, { awake: false, pack: 95 });
    const peer = spawn(sim, 'standin', pPos.x + 6, pPos.z, { awake: false, pack: 95 });
    const baseRadius = must(peer.get(Body)).radius;

    // Shot 1 hits `first` (wakes pack -> promotes `peer` to elite with radius * ENEMY.eliteRadius).
    const p1 = sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 1, ttl: 20, radius: 0.25, crit: false }),
      Position({ x: pPos.x + 2.8, z: pPos.z }),
      PrevPosition({ x: pPos.x + 2.8, z: pPos.z }),
      Velocity({ x: 20, z: 0 }),
    );
    sim.projExtra.set(p1, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: pPos.x + 2.8,
      sz: pPos.z,
      tx: pPos.x + 3,
      tz: pPos.z,
      total: 20,
      source: player(sim) as number,
    });

    // Shot 2 grazes `peer` at a lateral offset that ONLY intersects peer's promoted elite radius, not its base radius.
    const grazeZ = pPos.z + baseRadius + 0.25 + baseRadius * (ENEMY.eliteRadius - 1) * 0.5;
    const p2 = sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 5, ttl: 20, radius: 0.25, crit: false }),
      Position({ x: pPos.x + 5.9, z: grazeZ }),
      PrevPosition({ x: pPos.x + 5.9, z: grazeZ }),
      Velocity({ x: 20, z: 0 }),
    );
    sim.projExtra.set(p2, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: pPos.x + 5.9,
      sz: grazeZ,
      tx: pPos.x + 6,
      tz: grazeZ,
      total: 20,
      source: player(sim) as number,
    });

    const peerHpBefore = hpOf(peer);
    projectileStep(sim);

    expect(must(first.get(Enemy)).awake).toBe(true);
    expect(must(peer.get(Enemy)).elite).toBe(true);
    expect(must(peer.get(Health)).max).toBeGreaterThan(peerHpBefore);
    expect(hpOf(peer)).toBeLessThan(must(peer.get(Health)).max);
    expect(sim.events.some((ev) => ev.type === 'hit' && ev.target === (peer as number))).toBe(true);
  });
});
