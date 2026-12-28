/**
 * Plays the Zones of Sectors IV and V: start, floors, Zone boss, the way out, death. One module for both
 * (OpenSpec change sector4-hub-and-bleached-space, design.md). The special behaviour of their enemies and
 * their hazards live elsewhere.
 */
import { type Entity, getStore } from 'koota';
import { getSectorModule, registerSectorStepHandler } from '../content/registry';
import { TILESET_ECOLOGIES } from '../enemies';
import { buildLevel, type Level } from '../level';
import type { Sim } from '../world/sim';
import { Clock, Enemy, Health, Position, Run } from '../world/traits';
import { registerLiveBoss } from './bossChoreography';
import { payBossClearance } from './bossPayout';
import { openClearanceGate } from './clearanceGate';
import { spawnEnemy } from './combat';
import { FINALE_ARENA } from './finaleTuning';
import {
  collectLiveHostiles,
  enterLevel,
  getCachedWalkableTiles,
  loadLevel,
  resolveHubDepth,
} from './flowState';
import { must, run, type SimInternal } from './internal';
import {
  clearLateZone,
  isLateZoneOpen,
  type LateSectorId,
  type LateZone,
  lateBossLevel,
  lateNextFloor,
  lateProgress,
  lateZone,
  lateZoneLevel,
  reachLateFloor,
  resetLateFloor,
} from './lateSectorProgress';
import { type LateSectorRun, lateSectorRun, setLateSectorRun, withLateFloorPlan } from './lateSectorRun';
import {
  computeFloorDifficultyProfile,
  createSectorFloorDescent,
  deriveFloorSeed,
  descendToNextFloor,
  onFinalFloorBossDefeated,
  onFloorHostileDefeated,
  type SectorFloorDescentState,
  stepSectorFloorDescent,
} from './sectorFloorDescent';
import { zoneRunSeed } from './zoneRuns';

const BOSS_PACK = 9999;

/** Floors of the running Zone of Sector IV or V, or null outside of one. */
export const getLateFloorDescent = (sim: Sim): SectorFloorDescentState | null =>
  lateSectorRun(sim)?.descent ?? null;

/** Depth of the outpost the running Zone belongs to, or null outside of one. */
export function lateHubDepth(sim: Sim): number | null {
  const active = lateSectorRun(sim);
  const hub = active && getSectorModule(active.zone.sectorId)?.hub;
  return hub ? resolveHubDepth(hub.id) : null;
}

function buildFloor(z: LateZone, seed: number, floor: number): Level {
  const built = buildLevel('foundry', seed, floor, z.id);
  built.tilesetId = z.id;
  built.zoneId = z.id;
  return built;
}

/** Builds and enters a floor. Returns what the descent has to know about it. */
function enterFloor(sim: SimInternal, z: LateZone, zoneSeed: number, floor: number) {
  const plan = { profile: computeFloorDifficultyProfile(floor, z.floors, z.id), level: lateZoneLevel(z) };
  const built = buildFloor(z, deriveFloorSeed(zoneSeed, floor), floor);
  withLateFloorPlan(sim, plan, () => enterLevel(sim, built, 'foundry', floor));
  reachLateFloor(sim, z, floor);
  return {
    hostiles: collectLiveHostiles(sim),
    playerPos: playerPos(sim),
    walkableTiles: getCachedWalkableTiles(sim),
  };
}

function playerPos(sim: SimInternal): { x: number; z: number } {
  const { x, z } = sim.player ? must(sim.player.get(Position)) : sim.level.start;
  return { x, z };
}

export type DeployLateZoneResult =
  | { readonly ok: true; readonly floor: number }
  | { readonly ok: false; readonly reason: 'unknown_zone' | 'player_dead' | 'zone_locked' };

/** Starts a Zone on the floor it was left on. `ignoreZoneLocks` is for dev and test builds. */
export function deployLateZone(
  sim: Sim,
  zoneId: string,
  options: { readonly ignoreZoneLocks?: boolean } = {},
): DeployLateZoneResult {
  const s = sim as SimInternal;
  const z = lateZone(zoneId);
  if (!z) return { ok: false, reason: 'unknown_zone' };
  const r = run(s.world);
  if (r.flow !== 'playing') return { ok: false, reason: 'player_dead' };
  const progress = lateProgress(s, z.sectorId);
  if (!options.ignoreZoneLocks && !isLateZoneOpen(progress, z)) return { ok: false, reason: 'zone_locked' };
  const floor = lateNextFloor(progress, z);
  const { seed } = must(s.world.get(Clock));
  const zoneSeed = zoneRunSeed(s, z.id, seed, `${z.sectorId}:${z.id}:${r.sectorsCleared}`);
  const placed = enterFloor(s, z, zoneSeed, floor);
  const descent = createSectorFloorDescent({
    zoneId: z.id,
    zoneSeed,
    totalFloors: z.floors,
    initialFloor: floor,
    ...placed,
  });
  setLateSectorRun(s, { zone: z, descent, boss: null });
  return { ok: true, floor };
}

function descend(sim: SimInternal, active: LateSectorRun): boolean {
  const { zone, descent } = active;
  if (!descent.descentGateOpen) return false;
  const placed = enterFloor(sim, zone, descent.zoneSeed, descent.currentFloor + 1);
  descendToNextFloor(descent, placed.hostiles, placed);
  active.boss = null;
  return true;
}

/** Takes the open exit: one floor down, or from the last floor back to the outpost. Null outside a late Zone. */
export function exitLateFloor(sim: SimInternal): boolean | null {
  if (sim.level.zoneId === FINALE_ARENA.zoneId) {
    loadLevel(sim, 'hub', 4);
    return true;
  }
  const active = lateSectorRun(sim);
  if (!active) return null;
  const { descent } = active;
  if (descent.currentFloor < descent.totalFloors) return descend(sim, active);
  if (!descent.extractionGateOpen) return false;
  loadLevel(sim, 'hub', must(lateHubDepth(sim)));
  return true;
}

function spawnZoneBoss(sim: SimInternal, { zone, descent }: LateSectorRun): Entity {
  const at = descent.activeClearance.bossSpawnTile ?? sim.level.exit;
  const player = playerPos(sim);
  const spec = TILESET_ECOLOGIES[zone.id]?.boss;
  const boss = spawnEnemy(sim, spec?.baseKind ?? 'understudy', at.x, at.z, {
    pack: BOSS_PACK,
    elite: false,
    level: lateBossLevel(zone),
    awake: true,
    guard: false,
    hpMult: (spec?.hpMult ?? 1) * descent.difficultyProfile.bossHpMultiplier,
    damageMult: descent.difficultyProfile.bossDamageMult,
    angle: Math.atan2(player.x - at.x, player.z - at.z),
  });
  registerLiveBoss(sim, boss, { zoneId: zone.id });
  return boss;
}

const isAlive = (
  sim: SimInternal,
  e: Entity,
  healthStore?: ReturnType<typeof getStore<typeof Health>> | null,
): boolean =>
  sim.world.has(e) &&
  e.has(Enemy) &&
  e.has(Health) &&
  ((healthStore ?? getStore(sim.world, Health)).hp[(e as number) & 0xfffff] as number) > 0;

function finishZone(sim: SimInternal, { zone, descent, boss }: LateSectorRun): void {
  const events = onFinalFloorBossDefeated(descent);
  const payout = descent.activeClearance.bossLootPayout;
  if (events.length === 0) return;
  if (payout) payBossClearance(sim, payout, boss, descent.activeClearance.bossSpawnTile ?? sim.level.exit);
  clearLateZone(sim, zone);
  const r = run(sim.world);
  r.sectorsCleared += 1;
  sim.world.set(Run, r);
}

/** One step of the running Zone, if it belongs to this Sector. */
export function lateSectorStep(sim: SimInternal, sectorId: LateSectorId): void {
  const active = lateSectorRun(sim);
  if (active?.zone.sectorId !== sectorId) return;
  if (run(sim.world).flow === 'dead') {
    resetLateFloor(sim, active.zone);
    return;
  }
  const { descent } = active;
  const last = descent.currentFloor === descent.totalFloors;
  const before = descent.activeClearance.bossState;
  const hostiles = descent.activeClearance.hostiles;
  const syncPositions = descent.activeClearance.remainingHostiles <= 15;
  let fallenIds: (number | string)[] | null = null;
  let healthStore: ReturnType<typeof getStore<typeof Health>> | null = null;
  let posStore: ReturnType<typeof getStore<typeof Position>> | null = null;
  for (let i = 0; i < hostiles.length; i++) {
    const h = hostiles[i];
    if (!h?.alive) continue;
    const e = h.id as Entity;
    if (!sim.world.has(e) || !e.has(Enemy) || !e.has(Health)) {
      if (!fallenIds) fallenIds = [h.id];
      else fallenIds.push(h.id);
      continue;
    }
    healthStore ??= getStore(sim.world, Health);
    const row = (e as number) & 0xfffff;
    if ((healthStore.hp[row] as number) <= 0) {
      if (!fallenIds) fallenIds = [h.id];
      else fallenIds.push(h.id);
      continue;
    }
    if (syncPositions && e.has(Position)) {
      posStore ??= getStore(sim.world, Position);
      h.x = posStore.x[row] as number;
      h.z = posStore.z[row] as number;
    }
  }
  if (fallenIds) {
    if (!syncPositions && descent.activeClearance.remainingHostiles - fallenIds.length <= 5) {
      posStore ??= getStore(sim.world, Position);
      for (let i = 0; i < hostiles.length; i++) {
        const h = hostiles[i];
        if (!h?.alive) continue;
        const e = h.id as Entity;
        if (!sim.world.has(e) || !e.has(Position)) continue;
        const row = (e as number) & 0xfffff;
        h.x = posStore.x[row] as number;
        h.z = posStore.z[row] as number;
      }
    }
    const player = playerPos(sim);
    for (let i = 0; i < fallenIds.length; i++) {
      const tiles =
        last && descent.activeClearance.remainingHostiles <= 1 ? getCachedWalkableTiles(sim) : undefined;
      onFloorHostileDefeated(descent, fallenIds[i], player, tiles);
    }
  }
  // The step that starts the boss warning already counts as its first tick.
  if (before === 'dormant' && descent.activeClearance.bossState === 'telegraphing') {
    descent.tick += 1;
    descent.activeClearance.tick += 1;
  } else stepSectorFloorDescent(descent, 1);

  if (descent.floorStatus === 'boss_active') {
    active.boss ??= spawnZoneBoss(sim, active);
    if (!isAlive(sim, active.boss, healthStore)) finishZone(sim, active);
  }

  const open = last ? descent.extractionGateOpen : descent.descentGateOpen;
  const r = run(sim.world);
  if (r.exitOpen === open) return;
  r.exitOpen = open;
  sim.world.set(Run, r);
  if (open) openClearanceGate(sim);
}

registerSectorStepHandler('sector4', (sim) => lateSectorStep(sim as SimInternal, 'sector4'));
// 'sector5' itself is the finale.
registerSectorStepHandler('sector5:zones', (sim) => lateSectorStep(sim as SimInternal, 'sector5'));
