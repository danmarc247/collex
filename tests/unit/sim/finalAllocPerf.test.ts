/**
 * Regression & allocation-hygiene guards for the zero-alloc hot-path optimizations:
 * - `src/sim/observations.ts`: zero-alloc `ailments` & `point` reuse, pooled `npcs`,
 *   memoized `observeEffects` per `(sim, tick)` with mid-tick mutation detection, and
 *   frame-scoped `observeClock` reuse while preserving standalone snapshot isolation.
 * - `src/game/contracts/outpostGate.ts`: scalar input-guard caching across Outposts II–V.
 * - `src/game/hudSync/sector2.ts`: zero-alloc `sameServices` + scalar-guarded `services()`/`hazards()`.
 * - `src/game/contracts/telemetryWall.ts`: zero-alloc `clearedSector1ZoneMask` bitmask.
 * - `src/game/hudSync/outpostPanels.ts` & `panelKeys.ts`: zero-string dirty checks while open.
 * - `src/game/view/actors/hero-rig.ts`: pre-resolved bone indices with 0 `Map.get()` calls in `update()`.
 */
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { FinaleFacts, Narrator } from '../../../src/game/contracts/narrator';
import { createOutpostGateFeed } from '../../../src/game/contracts/outpostGate';
import { clearedSector1ZoneMask, clearedSector1Zones } from '../../../src/game/contracts/telemetryWall';
import { createOutpostPanels } from '../../../src/game/hudSync/outpostPanels';
import { createSector2Feed, sameServices } from '../../../src/game/hudSync/sector2';
import type { OutpostHudTarget } from '../../../src/game/hudSync/types';
import { HERO_BONES, HeroSkeleton } from '../../../src/game/view/actors/hero-rig';
import type {
  Outpost2ServiceHudStateContract,
  Sector2ProgressionOps,
} from '../../../src/sim/content/contracts';
import { getSectorModule, getSectorOps } from '../../../src/sim/content/registry';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import {
  createEmptyLoadouts,
  createEmptyStash,
  depositToStash,
  saveLoadoutPreset,
} from '../../../src/sim/economy';
import { generateItem } from '../../../src/sim/items';
import { aggregateTelemetryWall } from '../../../src/sim/npc/hubProgression';
import { observeClock, observeWorld, withObservationFrame } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import {
  applyAilmentBuildup,
  createHubBountiesState,
  createPrologueState,
  deployLateZone,
  deploySector1Zone,
  deploySector3Zone,
  ensureSector1State,
  getAilmentState,
  markZoneCleared,
  readLateZoneHazards,
  readSector3Behaviours,
  readSector4Behaviours,
  setSector1Progress,
} from '../../../src/sim/systems';
import { ensureSector2State, setSector2Progress } from '../../../src/sim/systems/flowState';
import { noActions } from '../../../src/sim/world/actions';
import { Health, Inventory, Npc, Position, PrevPosition, Run } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';

const sims: SimInternal[] = [];
function track(sim: SimInternal): SimInternal {
  sims.push(sim);
  return sim;
}
function makeSim(opts: Parameters<typeof createSim>[0]): SimInternal {
  return track(createSim(opts) as SimInternal);
}

afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
  vi.restoreAllMocks();
});

function enterPoiFloor(kind: 'store' | 'offer') {
  for (let seed = 1; seed < 40; seed++) {
    const sim = createSim({ seed }) as SimInternal;
    sim.prologue = createPrologueState({ skipPrologue: true });
    const { ok } = deploySector1Zone(sim, 'subdeck_media', { floorIndex: 2, ignoreZoneLocks: true });
    if (ok && sim.level.point?.kind === kind) {
      return { sim: track(sim), point: sim.level.point };
    }
    destroySim(sim);
  }
  throw new Error(`No ${kind} point found in seed range`);
}

describe('observations.ts zero-alloc frame fast paths', () => {
  test('reuses ailments references on unchanged frames and catches every field mutation while preserving isolation', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement', skipPrologue: true });
    const standalone0 = observeWorld(sim);

    const frameAil0 = withObservationFrame(sim, () => observeWorld(sim).ailments);
    expect(frameAil0).toEqual(standalone0.ailments);

    // Unchanged frame inside withObservationFrame reuses the exact cached object and slots.
    const frameAil1 = withObservationFrame(sim, () => observeWorld(sim).ailments);
    expect(frameAil1).toBe(frameAil0);
    expect(frameAil1.burn).toBe(frameAil0.burn);
    expect(frameAil1.poison).toBe(frameAil0.poison);
    expect(frameAil1.shock).toBe(frameAil0.shock);

    // Mutate burn via buildup -> immediately invalidated; old snapshot stays isolated.
    applyAilmentBuildup(sim, 'burn', 45, 'test');
    const frameAil2 = withObservationFrame(sim, () => observeWorld(sim).ailments);
    expect(frameAil2).not.toBe(frameAil0);
    expect(frameAil0.burn.buildup).toBe(0);
    expect(frameAil2.burn.buildup).toBeGreaterThan(0);

    // Second unchanged frame reuses the new reference.
    expect(withObservationFrame(sim, () => observeWorld(sim).ailments)).toBe(frameAil2);

    // Mutate each individual scalar field on shock/poison directly to ensure every field is checked.
    const live = getAilmentState(sim);
    const fields: (keyof typeof live.shock)[] = [
      'buildup',
      'active',
      'stacks',
      'remainingSteps',
      'tickTimer',
      'immunitySteps',
      'sinceBuildupSteps',
    ];
    let prev = frameAil2;
    for (const key of fields) {
      if (key === 'active') live.shock.active = !live.shock.active;
      else live.shock[key] = (live.shock[key] as number) + 1;
      const next = withObservationFrame(sim, () => observeWorld(sim).ailments);
      expect(next, `ailment field '${key}' mutation must invalidate cache`).not.toBe(prev);
      expect(withObservationFrame(sim, () => observeWorld(sim).ailments)).toBe(next);
      prev = next;
    }

    // Standalone observeWorld remains isolated from subsequent mutations.
    const snap = observeWorld(sim);
    const prevBurn = snap.ailments.burn.buildup;
    live.burn.buildup += 10;
    expect(snap.ailments.burn.buildup).toBe(prevBurn);
    expect(observeWorld(sim).ailments.burn.buildup).toBe(prevBurn + 10);
  });

  test('reuses point references inside withObservationFrame and invalidates on player proximity / guard / state changes', () => {
    const { sim, point } = enterPoiFloor('store');
    const standalone0 = observeWorld(sim);
    expect(standalone0.point).not.toBeNull();

    const p0 = withObservationFrame(sim, () => observeWorld(sim).point);
    expect(p0).toEqual(standalone0.point);

    // Steady-state frame returns exact same point reference.
    const p1 = withObservationFrame(sim, () => observeWorld(sim).point);
    expect(p1).toBe(p0);

    // Move player right onto the point so `near` flips true -> immediately refreshes.
    sim.player?.set(Position, { x: point.x, z: point.z });
    sim.player?.set(PrevPosition, { x: point.x, z: point.z });
    const p2 = withObservationFrame(sim, () => observeWorld(sim).point);
    expect(p2).not.toBe(p0);
    expect(p2?.near).toBe(true);
    expect(p0?.near).toBe(false);
    expect(withObservationFrame(sim, () => observeWorld(sim).point)).toBe(p2);

    // Step to mark `seen` true -> immediately refreshes.
    step(sim, noActions());
    const p3 = withObservationFrame(sim, () => observeWorld(sim).point);
    expect(p3).not.toBe(p2);
    expect(p3?.seen).toBe(true);
    expect(withObservationFrame(sim, () => observeWorld(sim).point)).toBe(p3);
  });

  test('pools npcs inside withObservationFrame while preserving standalone isolation', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const standalone0 = observeWorld(sim);
    expect(standalone0.npcs.length).toBeGreaterThan(0);

    const frame0 = withObservationFrame(sim, () => {
      const obs = observeWorld(sim);
      expect(obs.npcs).toEqual(standalone0.npcs);
      return { npcs: obs.npcs, row0: obs.npcs[0], x0: obs.npcs[0]?.x };
    });

    // Next frame reuses the exact pooled array and row object.
    withObservationFrame(sim, () => {
      const obs = observeWorld(sim);
      expect(obs.npcs).toBe(frame0.npcs);
      expect(obs.npcs[0]).toBe(frame0.row0);
    });

    // Mutate an NPC trait -> pooled slot reflects the update while standalone0 stays frozen at the old value.
    const npcEnt = sim.world.queryFirst(Npc);
    if (!npcEnt) throw new Error('missing hub npc');
    const prevNpc = npcEnt.get(Npc);
    if (!prevNpc) throw new Error('missing npc trait');
    npcEnt.set(Npc, { ...prevNpc, x: prevNpc.x + 2.5, braced: !prevNpc.braced });

    const standalone1 = observeWorld(sim);
    withObservationFrame(sim, () => {
      const obs = observeWorld(sim);
      expect(obs.npcs).toBe(frame0.npcs);
      expect(obs.npcs[0]).toBe(frame0.row0);
      expect(obs.npcs).toEqual(standalone1.npcs);
    });
    expect(standalone0.npcs[0]?.x).toBe(frame0.x0);
    expect(standalone1.npcs[0]?.x).toBe((frame0.x0 ?? 0) + 2.5);
  });

  test('memoizes observeEffects per (sim, tick) in Sectors 3-4 and detects both tick advances and mid-tick mutations', () => {
    // Sector 3 (gallery)
    const sim3 = makeSim({ seed: 7, scene: 'hub', save: saveAt(2, { cleared: 0, level: 13 }) });
    expect(deploySector3Zone(sim3, 'bloom_gallery', { ignoreZoneLocks: true }).ok).toBe(true);
    step(sim3, noActions());
    expect(readSector3Behaviours(sim3)).toBeDefined();

    const fx3a = withObservationFrame(sim3, () => observeWorld(sim3).effects);
    expect(fx3a.gallery).not.toBeNull();
    // Same tick, no mutation -> exact cached reference.
    expect(withObservationFrame(sim3, () => observeWorld(sim3).effects)).toBe(fx3a);

    // Mid-tick scalar mutation on gallery state -> immediately invalidates on the same tick.
    const gState = readSector3Behaviours(sim3);
    if (!gState) throw new Error('missing sector3 state');
    gState.vulnerabilitySteps = 42;
    const fx3b = withObservationFrame(sim3, () => observeWorld(sim3).effects);
    expect(fx3b).not.toBe(fx3a);
    expect(fx3b.gallery?.vulnerabilitySteps).toBe(42);
    expect(withObservationFrame(sim3, () => observeWorld(sim3).effects)).toBe(fx3b);

    // Advancing a sim tick invalidates & recomputes cleanly.
    step(sim3, noActions());
    const fx3c = withObservationFrame(sim3, () => observeWorld(sim3).effects);
    expect(fx3c).not.toBe(fx3b);
    expect(withObservationFrame(sim3, () => observeWorld(sim3).effects)).toBe(fx3c);

    // Sector 4 (bleach + late zone hazards)
    const sim4 = makeSim({ seed: 7, scene: 'hub', save: saveAt(3, { cleared: 0, level: 20 }) });
    expect(deployLateZone(sim4, 'white_void', { ignoreZoneLocks: true }).ok).toBe(true);
    step(sim4, noActions());
    const fx4a = withObservationFrame(sim4, () => observeWorld(sim4).effects);
    expect(fx4a.bleach).not.toBeNull();
    expect(withObservationFrame(sim4, () => observeWorld(sim4).effects)).toBe(fx4a);

    const bState = readSector4Behaviours(sim4);
    if (!bState) throw new Error('missing sector4 state');
    bState.chill = 33;
    const fx4b = withObservationFrame(sim4, () => observeWorld(sim4).effects);
    expect(fx4b).not.toBe(fx4a);
    expect(fx4b.bleach?.chill).toBe(33);

    const zState = readLateZoneHazards(sim4);
    if (zState) {
      zState.hazards.push({ x: 0, z: 0, room: 0, phase: 'idle', steps: 0, cycle: 0, hit: false });
      const fx4c = withObservationFrame(sim4, () => observeWorld(sim4).effects);
      expect(fx4c).not.toBe(fx4b);
      expect(fx4c.zone?.hazards.length).toBe(zState.hazards.length);
    }
  });

  test('observeClock reuses per-sim scratch inside withObservationFrame while standalone stays isolated', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const standalone0 = observeClock(sim);
    expect(standalone0?.tick).toBe(0);

    const c0 = withObservationFrame(sim, () => {
      const a = observeClock(sim);
      const b = observeClock(sim);
      expect(a).toBe(b);
      expect(a?.tick).toBe(0);
      return a;
    });

    step(sim, noActions());
    const c1 = withObservationFrame(sim, () => observeClock(sim));
    expect(c1).toBe(c0);
    expect(c1?.tick).toBe(1);
    // Standalone clock snapshot from before step() stayed isolated at tick 0.
    expect(standalone0?.tick).toBe(0);
    expect(observeClock(sim)?.tick).toBe(1);
  });
});

describe('createOutpostGateFeed scalar input-guard caching', () => {
  test('skips redundant gateZones/travel.status rebuilds in Outposts II–V and refreshes immediately on change', () => {
    // Outpost II (depth 1)
    const sim2 = makeSim({ seed: 7, scene: 'hub', save: saveAt(1, { cleared: 1, level: 10 }) });
    const sec2 = getSectorModule('sector2');
    if (!sec2?.travel) throw new Error('missing sector2 travel');
    const statusSpy2 = vi.spyOn(sec2.travel, 'status');

    const feed2 = createOutpostGateFeed(() => null);
    const g0 = feed2(sim2);
    expect(g0).not.toBeNull();
    const callsAfterFirst = statusSpy2.mock.calls.length;
    expect(callsAfterFirst).toBeGreaterThan(0);

    for (let i = 0; i < 10; i++) {
      expect(feed2(sim2)).toBe(g0);
    }
    // Zero rebuilds on steady-state frames!
    expect(statusSpy2.mock.calls.length).toBe(callsAfterFirst);

    // Update sector2Progress via setSector2Progress to clear the next zone -> invalidates immediately.
    const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
    if (!ops2) throw new Error('missing sector2 ops');
    const live2 = ensureSector2State(sim2);
    setSector2Progress(
      sim2,
      live2,
      ops2.syncZoneFromSectorClearance(live2.progress, {
        zoneId: 'ferrofluid_forge',
        remainingHostiles: 0,
        clearancePct: 100,
        mapEmptied: true,
        bossDefeated: true,
        tick: 120,
      }).state,
    );
    const g1 = feed2(sim2);
    expect(g1).not.toBe(g0);
    expect(g1?.zones.find((z) => z.id === 'ferrofluid_forge')?.status).toBe('cleared');
    const callsAfterUpdate = statusSpy2.mock.calls.length;
    expect(feed2(sim2)).toBe(g1);
    expect(statusSpy2.mock.calls.length).toBe(callsAfterUpdate);

    // Outpost V (depth 4) with narrator finaleFacts + conversation toggle
    const sim5 = makeSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });
    const sec5 = getSectorModule('sector5');
    if (!sec5?.travel) throw new Error('missing sector5 travel');
    const statusSpy5 = vi.spyOn(sec5.travel, 'status');

    let knowledge = 80;
    let talking = false;
    const makeNar = (): Narrator =>
      ({
        finaleFacts: (): FinaleFacts => ({
          chapter15Told: true,
          knowledge,
          chapter16Told: false,
          sovereignRisen: false,
          endingReached: false,
        }),
        conversation: () => (talking ? { lines: [], choices: [] } : null),
      }) as unknown as Narrator;

    const feed5 = createOutpostGateFeed(makeNar);
    const f0 = feed5(sim5);
    expect(f0?.finale?.story.chapter15Told).toBe(true);
    const calls5AfterFirst = statusSpy5.mock.calls.length;
    expect(calls5AfterFirst).toBeGreaterThan(0);

    for (let i = 0; i < 10; i++) {
      expect(feed5(sim5)).toBe(f0);
    }
    expect(statusSpy5.mock.calls.length).toBe(calls5AfterFirst);

    // Talking starts -> chapter15Told flips false -> immediate rebuild.
    talking = true;
    const f1 = feed5(sim5);
    expect(f1).not.toBe(f0);
    expect(f1?.finale?.story.chapter15Told).toBe(false);

    // Talking ends and knowledge hits 90 -> immediate rebuild, missing becomes empty.
    talking = false;
    knowledge = 90;
    const f2 = feed5(sim5);
    expect(f2).not.toBe(f1);
    expect(f2?.finale?.missing).toEqual([]);
  });
});

describe('sector2 sameServices & feed scalar guards + clearedSector1ZoneMask', () => {
  test('sameServices detects every single field mutation with zero Object.keys/Object.entries calls', () => {
    const base: Outpost2ServiceHudStateContract = {
      hubId: 'hub_foundry',
      unlocked: true,
      restockTier: 1,
      restockCostScrip: 120,
      repairCostScrip: 15,
      standingPoints: 50,
      standingTier: 2,
      maxCalibrationPip: 9,
      unlockedRecipes: ['r1'],
      zoneClearances: {
        sodium_lightbox: 'cleared',
        ferrofluid_forge: 'in_progress',
        amber_dew: 'uncleared',
      },
      capstoneDefeated: false,
      unlockedConsumableIds: ['sodium_coolant_vial'],
      consumableInventory: { sodium_coolant_vial: 2, ferrofluid_cleats: 1 },
      restockCycle: 1,
    };

    const keysSpy = vi.spyOn(Object, 'keys');
    const entriesSpy = vi.spyOn(Object, 'entries');

    expect(sameServices(base, { ...base, consumableInventory: { ...base.consumableInventory } })).toBe(true);

    const mutations: [string, Outpost2ServiceHudStateContract][] = [
      ['unlocked', { ...base, unlocked: false }],
      ['restockTier', { ...base, restockTier: 2 }],
      ['restockCostScrip', { ...base, restockCostScrip: 260 }],
      ['repairCostScrip', { ...base, repairCostScrip: 0 }],
      ['standingPoints', { ...base, standingPoints: 51 }],
      ['standingTier', { ...base, standingTier: 3 }],
      ['maxCalibrationPip', { ...base, maxCalibrationPip: 15 }],
      ['capstoneDefeated', { ...base, capstoneDefeated: true }],
      ['restockCycle', { ...base, restockCycle: 2 }],
      [
        'sodium_lightbox',
        { ...base, zoneClearances: { ...base.zoneClearances, sodium_lightbox: 'uncleared' } },
      ],
      [
        'ferrofluid_forge',
        { ...base, zoneClearances: { ...base.zoneClearances, ferrofluid_forge: 'cleared' } },
      ],
      ['amber_dew', { ...base, zoneClearances: { ...base.zoneClearances, amber_dew: 'cleared' } }],
      [
        'unlockedConsumableIds length',
        { ...base, unlockedConsumableIds: ['sodium_coolant_vial', 'ferrofluid_cleats'] },
      ],
      ['unlockedConsumableIds item', { ...base, unlockedConsumableIds: ['ferrofluid_cleats'] }],
      [
        'consumableInventory value',
        { ...base, consumableInventory: { sodium_coolant_vial: 3, ferrofluid_cleats: 1 } },
      ],
      [
        'consumableInventory added key',
        { ...base, consumableInventory: { ...base.consumableInventory, extra: 1 } },
      ],
      ['consumableInventory removed key', { ...base, consumableInventory: { sodium_coolant_vial: 2 } }],
      [
        'consumableInventory swapped key',
        { ...base, consumableInventory: { sodium_coolant_vial: 2, other_item: 1 } },
      ],
    ];

    for (const [label, mutated] of mutations) {
      expect(sameServices(base, mutated), `sameServices must detect '${label}'`).toBe(false);
    }
    expect(keysSpy).not.toHaveBeenCalled();
    expect(entriesSpy).not.toHaveBeenCalled();
  });

  test('createSector2Feed.services skips ops.getOutpost2HubHudState on unchanged frames and catches in-place mutations', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', depth: 1, skipPrologue: true });
    const run = sim.world.get(Run);
    if (!run) throw new Error('missing Run');
    const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
    if (!ops2) throw new Error('missing sector2 ops');
    const spy = vi.spyOn(ops2, 'getOutpost2HubHudState');

    const feed = createSector2Feed();
    const s0 = feed.services(sim, run);
    expect(s0).not.toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 10; i++) {
      expect(feed.services(sim, run)).toBe(s0);
    }
    expect(spy).toHaveBeenCalledTimes(1);

    // Mutate consumableInventory in place -> immediately detected!
    if (!sim.act2Hazards?.hub) throw new Error('missing act2Hazards.hub');
    sim.act2Hazards.hub.consumableInventory.sodium_coolant_vial =
      (sim.act2Hazards.hub.consumableInventory.sodium_coolant_vial ?? 0) + 1;
    const s1 = feed.services(sim, run);
    expect(s1).not.toBe(s0);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(feed.services(sim, run)).toBe(s1);
    expect(spy).toHaveBeenCalledTimes(2);

    // Mutate player HP (affects repairCostScrip) -> immediately detected!
    const h = sim.player?.get(Health);
    if (h && sim.player) sim.player.set(Health, { hp: Math.max(1, h.hp - 25), max: h.max });
    const s2 = feed.services(sim, run);
    expect(s2).not.toBe(s1);
    expect(s2?.repairCostScrip).toBeGreaterThan(s1?.repairCostScrip ?? 0);
  });

  test('clearedSector1ZoneMask matches clearedSector1Zones across every bit combination and legacy saves', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    expect(clearedSector1ZoneMask(sim)).toBe(0);
    expect(clearedSector1Zones(sim)).toEqual([]);

    const run0 = sim.world.get(Run);
    if (!run0) throw new Error('missing Run');
    // Legacy save fallback (no cleared zone records, sectorsCleared = 1, 2, 3, 5)
    for (const [count, expectedMask] of [
      [1, 0b001],
      [2, 0b011],
      [3, 0b111],
      [5, 0b111],
    ] as const) {
      sim.world.set(Run, { ...run0, sectorsCleared: count });
      expect(clearedSector1ZoneMask(sim)).toBe(expectedMask);
      expect(clearedSector1Zones(sim).length).toBe(Math.min(3, count));
    }

    // Explicit zone clearance overrides legacy sectorsCleared count (e.g. only zone 2 cleared while sectorsCleared=3)
    const s1 = ensureSector1State(sim);
    setSector1Progress(
      sim,
      s1,
      markZoneCleared(s1.progress, 'subdeck_media', { tick: 60, mapEmptied: true, bossDefeated: true }).state,
    );
    expect(clearedSector1ZoneMask(sim)).toBe(0b010);
    expect(clearedSector1Zones(sim)).toEqual(['subdeck_media']);

    setSector1Progress(
      sim,
      s1,
      markZoneCleared(s1.progress, 'cyanotype_vault', { tick: 120, mapEmptied: true, bossDefeated: true })
        .state,
    );
    expect(clearedSector1ZoneMask(sim)).toBe(0b110);
    expect(clearedSector1Zones(sim)).toEqual(['subdeck_media', 'cyanotype_vault']);

    setSector1Progress(
      sim,
      s1,
      markZoneCleared(s1.progress, 'corroded_noir', { tick: 180, mapEmptied: true, bossDefeated: true })
        .state,
    );
    expect(clearedSector1ZoneMask(sim)).toBe(0b111);
    expect(clearedSector1Zones(sim)).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);
  });
});

describe('outpostPanels zero-string dirty guards & HeroSkeleton pre-resolved bone indices', () => {
  test('createOutpostPanels skips Array.sort/join on steady-state open frames and updates synchronously on mutation', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');

    const stash = createEmptyStash();
    const item = generateItem(createRng(5), inv, { level: 2, tier: 2, kind: 'weapon' });
    inv.items.push(item);
    depositToStash(inv, stash, item.id, { tab: 0, slot: 0 });
    const presets = createEmptyLoadouts();
    saveLoadoutPreset(presets, 0, inv, { name: 'Alpha', skills: ['arc_discharge', null, null, null] });
    const bounties = createHubBountiesState(7, 1, { level: 2 });
    const seen = new Set<string>(['beat_a', 'beat_b']);

    const simExt = sim as unknown as {
      stash: typeof stash;
      loadouts: typeof presets;
      hubBounties: typeof bounties;
      seenBeatIds: Set<string>;
      telemetryWall?: ReturnType<typeof aggregateTelemetryWall>;
    };
    simExt.stash = stash;
    simExt.loadouts = presets;
    simExt.hubBounties = bounties;
    simExt.seenBeatIds = seen;

    let open: 'stash' | 'bounty' | 'telemetry' | null = 'stash';
    const updateStash = vi.fn();
    const updateBounties = vi.fn();
    const updateTelemetryWall = vi.fn();
    const hud: OutpostHudTarget = {
      getActiveOutpostPanel: () => open,
      updateStash,
      updateBounties,
      updateTelemetryWall,
    };
    const panels = createOutpostPanels(undefined);
    const ailments = getAilmentState(sim);

    // Warm each panel once inside an observation frame, then spy on sort/join across steady frames.
    withObservationFrame(sim, () => {
      for (const mode of ['stash', 'bounty', 'telemetry'] as const) {
        open = mode;
        panels.update(hud, sim, ailments);
      }
    });
    expect(updateStash).toHaveBeenCalledTimes(1);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);

    withObservationFrame(sim, () => {
      const sortSpy = vi.spyOn(Array.prototype, 'sort');
      const joinSpy = vi.spyOn(Array.prototype, 'join');
      for (const mode of ['stash', 'bounty', 'telemetry'] as const) {
        open = mode;
        for (let i = 0; i < 10; i++) panels.update(hud, sim, ailments);
      }
      expect(sortSpy).not.toHaveBeenCalled();
      expect(joinSpy).not.toHaveBeenCalled();
    });
    expect(updateStash).toHaveBeenCalledTimes(1);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);

    // Mutate stash tab item lock in place -> immediate synchronous update.
    open = 'stash';
    const stItem = stash.tabs[0]?.[0];
    if (stItem) stItem.locked = true;
    panels.update(hud, sim, ailments);
    expect(updateStash).toHaveBeenCalledTimes(2);

    // Mutate bounty progress in place -> immediate synchronous update.
    open = 'bounty';
    if (bounties.bounties[0]) {
      (bounties.bounties[0] as { progress: number }).progress += 1;
    }
    panels.update(hud, sim, ailments);
    expect(updateBounties).toHaveBeenCalledTimes(2);

    // Mutate seenBeatIds Set in place -> immediate synchronous update.
    open = 'telemetry';
    seen.add('beat_c');
    panels.update(hud, sim, ailments);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(2);
    simExt.telemetryWall = aggregateTelemetryWall({ clearedZoneIds: ['corroded_noir'], raresNeutralized: 5 });
    panels.update(hud, sim, ailments);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(3);
  });

  test('HeroSkeleton.update() executes with zero Map.prototype.get lookups across standing, gripped, and lying poses', () => {
    // Build a valid minimal KayKit-named bone hierarchy for HeroSkeleton.
    const parentOf: Partial<Record<(typeof HERO_BONES)[number], (typeof HERO_BONES)[number]>> = {
      hips: 'root',
      spine: 'hips',
      chest: 'spine',
      head: 'chest',
      upperarml: 'chest',
      lowerarml: 'upperarml',
      wristl: 'lowerarml',
      handl: 'wristl',
      handslotl: 'handl',
      upperarmr: 'chest',
      lowerarmr: 'upperarmr',
      wristr: 'lowerarmr',
      handr: 'wristr',
      handslotr: 'handr',
      upperlegl: 'hips',
      lowerlegl: 'upperlegl',
      footl: 'lowerlegl',
      toesl: 'footl',
      upperlegr: 'hips',
      lowerlegr: 'upperlegr',
      footr: 'lowerlegr',
      toesr: 'footr',
    };
    const posOfBone: Record<(typeof HERO_BONES)[number], [number, number, number]> = {
      root: [0, 0, 0],
      hips: [0, 0.9, 0],
      spine: [0, 0.2, 0],
      chest: [0, 0.25, 0],
      head: [0, 0.2, 0],
      upperarml: [0.2, 0.1, 0],
      lowerarml: [0.25, 0, 0],
      wristl: [0.25, 0, 0],
      handl: [0.08, 0, 0],
      handslotl: [0.05, 0, 0.05],
      upperarmr: [-0.2, 0.1, 0],
      lowerarmr: [-0.25, 0, 0],
      wristr: [-0.25, 0, 0],
      handr: [-0.08, 0, 0],
      handslotr: [-0.05, 0, 0.05],
      upperlegl: [0.1, -0.05, 0],
      lowerlegl: [0, -0.4, 0],
      footl: [0, -0.4, 0],
      toesl: [0, -0.05, 0.12],
      upperlegr: [-0.1, -0.05, 0],
      lowerlegr: [0, -0.4, 0],
      footr: [0, -0.4, 0],
      toesr: [0, -0.05, 0.12],
    };

    const byName = new Map<string, THREE.Bone>();
    const bones: THREE.Bone[] = [];
    for (const name of HERO_BONES) {
      const b = new THREE.Bone();
      b.name = name;
      const [x, y, z] = posOfBone[name];
      b.position.set(x, y, z);
      const pName = parentOf[name];
      if (pName) byName.get(pName)?.add(b);
      byName.set(name, b);
      bones.push(b);
    }
    const rigRoot = new THREE.Group();
    rigRoot.add(bones[0] as THREE.Bone);
    rigRoot.updateMatrixWorld(true);

    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial());
    mesh.bind(new THREE.Skeleton(bones));

    const hero = new HeroSkeleton(mesh);
    try {
      hero.grip = { axis: new THREE.Vector3(0, 0, 1), dist: 0.35 };
      // Warm coat initialization
      hero.update(1 / 60, false);

      const mapGetSpy = vi.spyOn(Map.prototype, 'get');
      // Standing + gripped update
      hero.update(1 / 60, false);
      hero.update(1 / 60, true);
      // Lying pose (triggers settle() + lowest() path)
      (bones[1] as THREE.Bone).position.y = 0.2;
      hero.update(1 / 60, false);

      expect(mapGetSpy).not.toHaveBeenCalled();
    } finally {
      hero.dispose();
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
});
