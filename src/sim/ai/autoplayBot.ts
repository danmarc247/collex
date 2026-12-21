/**
 * Pure deterministic autonomous playthrough bot (`src/sim/ai/autoplayBot.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Inspects `Sim` state and emits standard `Actions` frames for combat, kiting/dodging,
 * loot pickup, BFS frontier exploration, stall backtracking, and exit extraction.
 */

import { type Actions, noActions } from '../actions';
import { HEX_DIRS, hexToWorld } from '../hex';
import { cellAt, lineOfSight } from '../nav';
import type { NavGrid, Sim } from '../sim';
import { step } from '../step';
import { summarize } from '../summary';
import { advancePrologueEvent, spawnPrologueGuaranteedWhiteDrop } from '../systems/flow';
import { MANUAL_GEAR_PICKUP_RADIUS } from '../systems/loot';
import { Clock, Drop, Enemy, Health, Inventory, Player, Position, Projectile, Run } from '../traits';
import { DODGE, PLAYER, WEAPONS } from '../tuning';

export type AutoplayMode = 'EXPLORE' | 'COMBAT' | 'LOOT' | 'BACKTRACK' | 'EXTRACT';

export interface AutoplayTarget {
  x: number;
  z: number;
  label: string;
  cell?: number;
}

export interface AutoplayBotState {
  mode: AutoplayMode;
  visitedCells: Set<number>;
  blacklistedCells: Set<number>;
  stallTicks: number;
  lastPos: { x: number; z: number } | null;
  target: AutoplayTarget | null;
  kills: number;
  pickups: number;
  /** Internal deterministic navigation & bookkeeping state. */
  backtrackTicks: number;
  cachedPath: number[];
  cachedGoalCell: number;
  repathCooldown: number;
  interactToggle: boolean;
  lastObservedTick: number;
  lastLevelKey: string;
  prologueDistanceMoved: number;
}

export interface RunAutoplayZoneOptions {
  maxSteps?: number;
  botState?: AutoplayBotState;
}

export interface RunAutoplayZoneResult {
  cleared: boolean;
  steps: number;
  kills: number;
  pickups: number;
  finalMode: AutoplayMode;
  summaryHash: string;
}

const STALL_DISTANCE_METERS = 0.25;
const STALL_TICK_LIMIT = 60;
const BACKTRACK_DURATION_TICKS = 28;
const COMBAT_ENGAGE_RADIUS = 16;
const DODGE_THREAT_RADIUS = 2.9;
const BOSS_TELEGRAPH_DODGE_RADIUS = 5.5;
const PROJECTILE_DODGE_RADIUS = 2.6;
const PICKUP_APPROACH_RADIUS = MANUAL_GEAR_PICKUP_RADIUS - 0.35;
const EXIT_APPROACH_RADIUS = PLAYER.stationRange - 0.75;
const STIM_HP_RATIO = 0.48;
const VENT_HAZARD_MARGIN = 0.65;
const POOL_HAZARD_MARGIN = 0.45;

interface FloorHazardZone {
  x: number;
  z: number;
  radius: number;
  urgent: boolean;
}

const tmpWorld = { x: 0, z: 0 };

// Reusable BFS scratch buffers (zero per-call allocation; O(1) visited reset via stamp).
let bfsCap = 0;
let bfsParent = new Int32Array(0);
let bfsSeen = new Uint32Array(0);
let bfsQueue = new Int32Array(0);
let bfsStamp = 1;

function ensureBfsBuffers(n: number): number {
  if (n > bfsCap) {
    bfsCap = n;
    bfsParent = new Int32Array(n);
    bfsSeen = new Uint32Array(n);
    bfsQueue = new Int32Array(n);
    bfsStamp = 1;
  } else {
    bfsStamp++;
    if (bfsStamp >= 0xffff_fffe) {
      bfsSeen.fill(0);
      bfsStamp = 1;
    }
  }
  return bfsStamp;
}

/** Creates a fresh, deterministic state container for `stepAutoplayBot`. */
export function createAutoplayBotState(): AutoplayBotState {
  return {
    mode: 'EXPLORE',
    visitedCells: new Set<number>(),
    blacklistedCells: new Set<number>(),
    stallTicks: 0,
    lastPos: null,
    target: null,
    kills: 0,
    pickups: 0,
    backtrackTicks: 0,
    cachedPath: [],
    cachedGoalCell: -1,
    repathCooldown: 0,
    interactToggle: false,
    lastObservedTick: -1,
    lastLevelKey: '',
    prologueDistanceMoved: 0,
  };
}

function levelKey(sim: Sim): string {
  return `${sim.level.theme}:${sim.level.depth}:${sim.level.seed}:${sim.level.w}x${sim.level.h}`;
}

function resetNavigationForLevel(bot: AutoplayBotState, key: string): void {
  bot.lastLevelKey = key;
  bot.visitedCells.clear();
  bot.blacklistedCells.clear();
  bot.stallTicks = 0;
  bot.backtrackTicks = 0;
  bot.lastPos = null;
  bot.target = null;
  bot.cachedPath = [];
  bot.cachedGoalCell = -1;
  bot.repathCooldown = 0;
  bot.interactToggle = false;
}

function observeEvents(sim: Sim, bot: AutoplayBotState): void {
  const tick = sim.world.get(Clock)?.tick ?? 0;
  if (tick === bot.lastObservedTick) return;
  bot.lastObservedTick = tick;
  for (const ev of sim.events) {
    if (ev.type === 'hit' && !ev.player && ev.killed) {
      bot.kills++;
    } else if (ev.type === 'pickup') {
      bot.pickups++;
    }
  }
}

function markVisitedNeighborhood(nav: NavGrid, centerCell: number, visited: Set<number>): void {
  if (centerCell < 0) return;
  const { w, h, walk } = nav;
  visited.add(centerCell);
  const cx = centerCell % w;
  const cz = (centerCell - cx) / w;
  const dirs1 = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  for (let d = 0; d < 6; d++) {
    const pair = dirs1[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] !== 1) continue;
    visited.add(ni);
    const dirs2 = HEX_DIRS[nz & 1] as readonly (readonly [number, number])[];
    for (let d2 = 0; d2 < 6; d2++) {
      const pair2 = dirs2[d2] as readonly [number, number];
      const nx2 = nx + pair2[0];
      const nz2 = nz + pair2[1];
      if (nx2 < 0 || nz2 < 0 || nx2 >= w || nz2 >= h) continue;
      const ni2 = nz2 * w + nx2;
      if (walk[ni2] === 1) visited.add(ni2);
    }
  }
}

function nearestWalkableCell(nav: NavGrid, cell: number): number {
  if (cell < 0 || cell >= nav.walk.length) return -1;
  if (nav.walk[cell] === 1) return cell;
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] === 1) return ni;
  }
  return -1;
}

function reconstructPath(parent: Int32Array, startCell: number, goalCell: number): number[] {
  const rev: number[] = [];
  let cur = goalCell;
  while (cur !== -1 && cur !== startCell) {
    rev.push(cur);
    cur = parent[cur] ?? -1;
  }
  rev.reverse();
  return rev;
}

function collectActiveFloorHazards(sim: Sim): FloorHazardZone[] {
  const act2 = sim.act2Hazards;
  if (!act2) return [];
  const hazards: FloorHazardZone[] = [];
  for (const vent of act2.vents) {
    if (vent.phase === 'telegraph' || vent.phase === 'erupting') {
      hazards.push({
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius + VENT_HAZARD_MARGIN,
        urgent: true,
      });
    }
  }
  const surgeScale = Math.max(1, act2.surge.activeRadiusScale);
  const highSurge = act2.surge.phase === 'high_surge';
  for (const pool of act2.pools) {
    if (
      pool.damagePerStep > 0 ||
      pool.thermalPerStep > 0 ||
      pool.kind === 'molten_sodium' ||
      pool.kind === 'ferrofluid'
    ) {
      const scale = pool.kind === 'ferrofluid' ? surgeScale : 1;
      hazards.push({
        x: pool.x,
        z: pool.z,
        radius: pool.baseRadius * scale + POOL_HAZARD_MARGIN,
        urgent: pool.damagePerStep > 0 || (pool.kind === 'ferrofluid' && highSurge),
      });
    }
  }
  return hazards;
}

function buildHazardCellSet(nav: NavGrid, hazards: readonly FloorHazardZone[]): Set<number> | null {
  if (hazards.length === 0) return null;
  const set = new Set<number>();
  const { w, h, walk } = nav;
  for (const hz of hazards) {
    const center = cellAt(nav, hz.x, hz.z);
    if (center < 0) continue;
    const cc = center % w;
    const cr = (center - cc) / w;
    const span = Math.ceil(hz.radius * 2) + 2;
    const r2 = hz.radius * hz.radius;
    const minC = Math.max(0, cc - span);
    const maxC = Math.min(w - 1, cc + span);
    const minR = Math.max(0, cr - span);
    const maxR = Math.min(h - 1, cr + span);
    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        const idx = row * w + col;
        if (walk[idx] !== 1) continue;
        const pt = hexToWorld(col, row, tmpWorld);
        const dx = pt.x - hz.x;
        const dz = pt.z - hz.z;
        if (dx * dx + dz * dz <= r2) {
          set.add(idx);
        }
      }
    }
  }
  return set.size > 0 ? set : null;
}

function segmentHitsHazard(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  hazards: readonly FloorHazardZone[],
): boolean {
  if (hazards.length === 0) return false;
  const vx = x1 - x0;
  const vz = z1 - z0;
  const lenSq = vx * vx + vz * vz;
  for (const hz of hazards) {
    let t = 0;
    if (lenSq > 1e-6) {
      t = ((hz.x - x0) * vx + (hz.z - z0) * vz) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = x0 + vx * t;
    const cz = z0 + vz * t;
    const dx = hz.x - cx;
    const dz = hz.z - cz;
    if (dx * dx + dz * dz <= hz.radius * hz.radius) {
      return true;
    }
  }
  return false;
}

function findOverlappingHazard(
  px: number,
  pz: number,
  hazards: readonly FloorHazardZone[],
): FloorHazardZone | null {
  let best: FloorHazardZone | null = null;
  let bestDist = Infinity;
  for (const hz of hazards) {
    if (!hz.urgent) continue;
    const dist = Math.hypot(px - hz.x, pz - hz.z);
    if (dist <= hz.radius && dist < bestDist - 1e-5) {
      bestDist = dist;
      best = hz;
    }
  }
  return best;
}

function bfsPathInternal(
  nav: NavGrid,
  startCell: number,
  goalCell: number,
  avoidA: ReadonlySet<number> | null,
  avoidB: ReadonlySet<number> | null,
): number[] {
  const n = nav.w * nav.h;
  if (startCell < 0 || goalCell < 0 || startCell >= n || goalCell >= n) return [];
  if (startCell === goalCell) return [goalCell];
  const { w, h, walk } = nav;
  const stamp = ensureBfsBuffers(n);
  let head = 0;
  let tail = 0;
  bfsSeen[startCell] = stamp;
  bfsParent[startCell] = -1;
  bfsQueue[tail++] = startCell;

  while (head < tail) {
    const cur = bfsQueue[head++] as number;
    if (cur === goalCell) return reconstructPath(bfsParent, startCell, goalCell);
    const cx = cur % w;
    const cz = (cur - cx) / w;
    const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      const pair = dirs[d] as readonly [number, number];
      const nx = cx + pair[0];
      const nz = cz + pair[1];
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const ni = nz * w + nx;
      if (bfsSeen[ni] === stamp) continue;
      if (walk[ni] !== 1 && ni !== goalCell) continue;
      if (avoidA && ni !== goalCell && avoidA.has(ni)) continue;
      if (avoidB && ni !== goalCell && avoidB.has(ni)) continue;
      bfsSeen[ni] = stamp;
      bfsParent[ni] = cur;
      bfsQueue[tail++] = ni;
    }
  }
  return [];
}

function findHexPath(
  nav: NavGrid,
  startCell: number,
  rawGoalCell: number,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): number[] {
  const goalCell = nearestWalkableCell(nav, rawGoalCell);
  if (goalCell < 0) return [];
  const bl = blacklisted.size > 0 ? blacklisted : null;
  if (hazardCells && hazardCells.size > 0) {
    const safePath = bfsPathInternal(nav, startCell, goalCell, bl, hazardCells);
    if (safePath.length > 0) return safePath;
  }
  const path = bfsPathInternal(nav, startCell, goalCell, bl, null);
  if (path.length > 0 || !bl) return path;
  return bfsPathInternal(nav, startCell, goalCell, null, null);
}

function findNearestFrontierInternal(
  nav: NavGrid,
  startCell: number,
  visitedSet: ReadonlySet<number>,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): { goalCell: number; path: number[] } | null {
  const n = nav.w * nav.h;
  if (startCell < 0 || startCell >= n) return null;
  const { w, h, walk } = nav;
  const stamp = ensureBfsBuffers(n);
  let head = 0;
  let tail = 0;
  bfsSeen[startCell] = stamp;
  bfsParent[startCell] = -1;
  bfsQueue[tail++] = startCell;

  while (head < tail) {
    const cur = bfsQueue[head++] as number;
    if (cur !== startCell && !visitedSet.has(cur) && !blacklisted.has(cur) && !hazardCells?.has(cur)) {
      return { goalCell: cur, path: reconstructPath(bfsParent, startCell, cur) };
    }
    const cx = cur % w;
    const cz = (cur - cx) / w;
    const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      const pair = dirs[d] as readonly [number, number];
      const nx = cx + pair[0];
      const nz = cz + pair[1];
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const ni = nz * w + nx;
      if (bfsSeen[ni] === stamp || walk[ni] !== 1 || blacklisted.has(ni)) continue;
      if (hazardCells?.has(ni)) continue;
      bfsSeen[ni] = stamp;
      bfsParent[ni] = cur;
      bfsQueue[tail++] = ni;
    }
  }
  return null;
}

function findNearestFrontier(
  nav: NavGrid,
  startCell: number,
  visitedSet: ReadonlySet<number>,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): { goalCell: number; path: number[] } | null {
  if (hazardCells && hazardCells.size > 0) {
    const safe = findNearestFrontierInternal(nav, startCell, visitedSet, blacklisted, hazardCells);
    if (safe) return safe;
  }
  return findNearestFrontierInternal(nav, startCell, visitedSet, blacklisted, null);
}

function countWalkableNeighbors(nav: NavGrid, cell: number): number {
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  let count = 0;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    if (walk[nz * w + nx] === 1) count++;
  }
  return count;
}

function pickOpenNeighborCell(
  nav: NavGrid,
  cell: number,
  blacklisted: ReadonlySet<number>,
  hazardCells: ReadonlySet<number> | null,
): number {
  if (cell < 0) return -1;
  const { w, h, walk } = nav;
  const cx = cell % w;
  const cz = (cell - cx) / w;
  const dirs = HEX_DIRS[cz & 1] as readonly (readonly [number, number])[];
  let bestCell = -1;
  let bestScore = -1000;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nx = cx + pair[0];
    const nz = cz + pair[1];
    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
    const ni = nz * w + nx;
    if (walk[ni] !== 1 || blacklisted.has(ni)) continue;
    const hazardPenalty = hazardCells?.has(ni) ? -100 : 0;
    const score = countWalkableNeighbors(nav, ni) + hazardPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestCell = ni;
    }
  }
  return bestCell;
}

function steerAlongPath(
  sim: Sim,
  px: number,
  pz: number,
  goalX: number,
  goalZ: number,
  bot: AutoplayBotState,
  goalCell: number,
  hazards: readonly FloorHazardZone[],
  hazardCells: ReadonlySet<number> | null,
): { moveX: number; moveZ: number } {
  const nav = sim.nav;
  const directDx = goalX - px;
  const directDz = goalZ - pz;
  const directDist = Math.hypot(directDx, directDz);
  if (directDist < 1e-4) return { moveX: 0, moveZ: 0 };

  // Fast path: clear line of sight at short-to-medium range with no blacklisted detours or active hazards.
  if (
    directDist <= 10 &&
    bot.blacklistedCells.size === 0 &&
    !segmentHitsHazard(px, pz, goalX, goalZ, hazards) &&
    lineOfSight(nav, sim.level, px, pz, goalX, goalZ)
  ) {
    return { moveX: directDx / directDist, moveZ: directDz / directDist };
  }

  const startCell = cellAt(nav, px, pz);
  if (startCell < 0 || goalCell < 0 || startCell === goalCell) {
    return { moveX: directDx / directDist, moveZ: directDz / directDist };
  }

  // Invalidate cached path if the next waypoint became hazardous.
  if (hazardCells && bot.cachedPath.length > 0 && hazardCells.has(bot.cachedPath[0] as number)) {
    bot.cachedPath = [];
    bot.repathCooldown = 0;
  }

  if (bot.cachedPath.length === 0 || bot.repathCooldown <= 0) {
    bot.cachedPath = findHexPath(nav, startCell, goalCell, bot.blacklistedCells, hazardCells);
    bot.cachedGoalCell = goalCell;
    bot.repathCooldown = 24;
  } else {
    bot.repathCooldown--;
  }

  // Advance past waypoints already reached.
  while (bot.cachedPath.length > 0) {
    const headCell = bot.cachedPath[0] as number;
    const hc = headCell % nav.w;
    const hr = (headCell - hc) / nav.w;
    const pt = hexToWorld(hc, hr, tmpWorld);
    if (Math.hypot(pt.x - px, pt.z - pz) < 0.55) {
      bot.cachedPath.shift();
    } else {
      break;
    }
  }

  let tx = goalX;
  let tz = goalZ;
  if (bot.cachedPath.length > 0) {
    const nextCell = bot.cachedPath[0] as number;
    const nc = nextCell % nav.w;
    const nr = (nextCell - nc) / nav.w;
    const pt = hexToWorld(nc, nr, tmpWorld);
    tx = pt.x;
    tz = pt.z;
  }

  const dx = tx - px;
  const dz = tz - pz;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return { moveX: 0, moveZ: 0 };
  return { moveX: dx / len, moveZ: dz / len };
}

interface EnemyCandidate {
  entityId: number;
  x: number;
  z: number;
  dist: number;
  awake: boolean;
  windupOrStrike: boolean;
  isBoss: boolean;
}

function isBossEntity(sim: Sim, entityId: number, kind: string): boolean {
  return kind === 'understudy' || Boolean(sim.sector2EntityMeta?.[entityId]?.isBoss);
}

function findNearestEnemy(sim: Sim, px: number, pz: number): EnemyCandidate | null {
  let best: EnemyCandidate | null = null;
  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = e.get(Enemy);
    const p = e.get(Position);
    const h = e.get(Health);
    if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    const entityId = e as number;
    if (
      !best ||
      dist < best.dist - 1e-5 ||
      (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId)
    ) {
      best = {
        entityId,
        x: p.x,
        z: p.z,
        dist,
        awake: E.awake,
        windupOrStrike: E.state === 'windup' || E.state === 'strike',
        isBoss: isBossEntity(sim, entityId, E.kind),
      };
    }
  }
  return best;
}

function findBossTelegraphThreat(sim: Sim, px: number, pz: number): EnemyCandidate | null {
  let best: EnemyCandidate | null = null;
  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = e.get(Enemy);
    const p = e.get(Position);
    const h = e.get(Health);
    if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') continue;
    const entityId = e as number;
    if (!isBossEntity(sim, entityId, E.kind)) continue;
    if (E.state !== 'windup' && E.state !== 'strike') continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist > BOSS_TELEGRAPH_DODGE_RADIUS) continue;
    if (
      !best ||
      dist < best.dist - 1e-5 ||
      (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId)
    ) {
      best = {
        entityId,
        x: p.x,
        z: p.z,
        dist,
        awake: E.awake,
        windupOrStrike: true,
        isBoss: true,
      };
    }
  }
  return best;
}

interface DropCandidate {
  entityId: number;
  x: number;
  z: number;
  dist: number;
  isItem: boolean;
}

function findNearestItemDrop(sim: Sim, px: number, pz: number): DropCandidate | null {
  let best: DropCandidate | null = null;
  for (const e of sim.world.query(Drop, Position)) {
    const d = e.get(Drop);
    const p = e.get(Position);
    if (!d || !p || d.what !== 'item' || !d.item) continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    const entityId = e as number;
    if (
      !best ||
      dist < best.dist - 1e-5 ||
      (Math.abs(dist - best.dist) <= 1e-5 && entityId < best.entityId)
    ) {
      best = { entityId, x: p.x, z: p.z, dist, isItem: true };
    }
  }
  return best;
}

function findIncomingProjectileThreat(sim: Sim, px: number, pz: number): { x: number; z: number } | null {
  let bestDist = PROJECTILE_DODGE_RADIUS;
  let threat: { x: number; z: number } | null = null;
  for (const e of sim.world.query(Projectile, Position)) {
    const pr = e.get(Projectile);
    const p = e.get(Position);
    if (!pr || !p || pr.fromPlayer) continue;
    const dist = Math.hypot(p.x - px, p.z - pz);
    if (dist < bestDist) {
      bestDist = dist;
      threat = { x: p.x, z: p.z };
    }
  }
  return threat;
}

/**
 * Computes one deterministic `Actions` frame from the current `Sim` state and mutates `botState`.
 */
export function stepAutoplayBot(sim: Sim, botState: AutoplayBotState): Actions {
  const actions = noActions();
  observeEvents(sim, botState);

  const key = levelKey(sim);
  if (key !== botState.lastLevelKey) {
    resetNavigationForLevel(botState, key);
  }

  const run = sim.world.get(Run);
  const pe = sim.world.queryFirst(Player, Position, Health);
  if (!run || !pe || run.flow === 'dead') {
    return actions;
  }

  const pos = pe.get(Position);
  const hp = pe.get(Health);
  const player = pe.get(Player);
  if (!pos || !hp || !player || hp.hp <= 0 || player.state === 'dead') {
    return actions;
  }

  const px = pos.x;
  const pz = pos.z;
  const playerCell = cellAt(sim.nav, px, pz);
  markVisitedNeighborhood(sim.nav, playerCell, botState.visitedCells);

  // Use stim when injured.
  const inv = sim.world.get(Inventory);
  if (inv && inv.stims > 0 && hp.hp < hp.max * STIM_HP_RATIO) {
    actions.commands.push({ type: 'useStim' });
  }

  // Prologue equip beat: if we already picked up the guaranteed sample item, equip it immediately.
  if (
    sim.prologue &&
    !sim.prologue.prologueCompleted &&
    sim.prologue.step === 'pickup_and_equip' &&
    sim.prologue.sampleItemPickedUp &&
    !sim.prologue.sampleItemEquipped &&
    inv &&
    inv.items.length > 0
  ) {
    const newest = inv.items[inv.items.length - 1];
    if (newest) {
      actions.commands.push({ type: 'equip', itemId: newest.id });
    }
  }

  // Update stall tracker.
  if (!botState.lastPos) {
    botState.lastPos = { x: px, z: pz };
    botState.stallTicks = 0;
  } else {
    const moved = Math.hypot(px - botState.lastPos.x, pz - botState.lastPos.z);
    if (moved >= STALL_DISTANCE_METERS) {
      botState.lastPos.x = px;
      botState.lastPos.z = pz;
      botState.stallTicks = 0;
    } else {
      botState.stallTicks++;
    }
  }

  const nearestEnemy = findNearestEnemy(sim, px, pz);
  const nearestItemDrop = findNearestItemDrop(sim, px, pz);
  const weapon = WEAPONS[player.weaponClass ?? 'baton'];
  const isRanged = weapon.projectile !== null;
  const attackRange = isRanged ? 9.5 : weapon.range[0] + 0.35;
  const canAttackNow =
    nearestEnemy !== null &&
    nearestEnemy.dist <= attackRange &&
    (!isRanged || lineOfSight(sim.nav, sim.level, px, pz, nearestEnemy.x, nearestEnemy.z));

  // Don't count standing still to swing at an enemy in range as a navigation stall.
  if (canAttackNow && botState.mode === 'COMBAT') {
    botState.stallTicks = 0;
  }

  // Trigger stall recovery -> BACKTRACK.
  if (botState.stallTicks >= STALL_TICK_LIMIT) {
    botState.mode = 'BACKTRACK';
    botState.backtrackTicks = BACKTRACK_DURATION_TICKS;
    botState.stallTicks = 0;
    botState.lastPos = { x: px, z: pz };
    const blockedCell = botState.cachedPath[0] ?? botState.target?.cell ?? -1;
    const exitCell = cellAt(sim.nav, sim.level.exit.x, sim.level.exit.z);
    if (blockedCell >= 0 && blockedCell !== playerCell && blockedCell !== exitCell) {
      botState.blacklistedCells.add(blockedCell);
    }
    botState.cachedPath = [];
    botState.cachedGoalCell = -1;
    botState.repathCooldown = 0;
  }

  const canDodge = player.dodgeCooldown === 0 && player.energy >= DODGE.cost && player.state !== 'dodge';
  const floorHazards = collectActiveFloorHazards(sim);
  const hazardCells = buildHazardCellSet(sim.nav, floorHazards);

  // 0. Reactive evasion for boss telegraphs or active slag/ferrofluid floor hazards overlapping player.
  const bossTelegraph = findBossTelegraphThreat(sim, px, pz);
  if (bossTelegraph && canDodge) {
    botState.mode = 'COMBAT';
    const dx = px - bossTelegraph.x;
    const dz = pz - bossTelegraph.z;
    const len = Math.hypot(dx, dz) || 1;
    actions.moveX = (-dz / len) * 0.72 + (dx / len) * 0.69;
    actions.moveZ = (dx / len) * 0.72 + (dz / len) * 0.69;
    actions.aimX = bossTelegraph.x;
    actions.aimZ = bossTelegraph.z;
    actions.dodge = true;
    botState.target = {
      x: bossTelegraph.x,
      z: bossTelegraph.z,
      label: `BOSS_DODGE#${bossTelegraph.entityId}`,
      cell: cellAt(sim.nav, bossTelegraph.x, bossTelegraph.z),
    };
    return actions;
  }

  const overlappingHazard = findOverlappingHazard(px, pz, floorHazards);
  if (overlappingHazard) {
    const dx = px - overlappingHazard.x;
    const dz = pz - overlappingHazard.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      actions.moveX = dx / len;
      actions.moveZ = dz / len;
    } else {
      const safeNeighbor = pickOpenNeighborCell(sim.nav, playerCell, botState.blacklistedCells, hazardCells);
      if (safeNeighbor >= 0) {
        const sc = safeNeighbor % sim.nav.w;
        const sr = (safeNeighbor - sc) / sim.nav.w;
        const pt = hexToWorld(sc, sr, tmpWorld);
        const sdx = pt.x - px;
        const sdz = pt.z - pz;
        const slen = Math.hypot(sdx, sdz) || 1;
        actions.moveX = sdx / slen;
        actions.moveZ = sdz / slen;
      } else {
        actions.moveX = 1;
        actions.moveZ = 0;
      }
    }
    actions.aimX = px + actions.moveX * 3;
    actions.aimZ = pz + actions.moveZ * 3;
    if (canDodge) {
      actions.dodge = true;
    }
    botState.target = {
      x: px + actions.moveX * 2,
      z: pz + actions.moveZ * 2,
      label: 'HAZARD_EVADE',
      cell: playerCell,
    };
    return actions;
  }

  // 1. BACKTRACK mode: route around walls/obstacles cleanly.
  if (botState.backtrackTicks > 0) {
    botState.mode = 'BACKTRACK';
    botState.backtrackTicks--;
    const escapeCell = pickOpenNeighborCell(sim.nav, playerCell, botState.blacklistedCells, hazardCells);
    if (escapeCell >= 0) {
      const ec = escapeCell % sim.nav.w;
      const er = (escapeCell - ec) / sim.nav.w;
      const pt = hexToWorld(ec, er, tmpWorld);
      const dx = pt.x - px;
      const dz = pt.z - pz;
      const len = Math.hypot(dx, dz) || 1;
      actions.moveX = dx / len;
      actions.moveZ = dz / len;
      actions.aimX = pt.x;
      actions.aimZ = pt.z;
      botState.target = { x: pt.x, z: pt.z, label: 'BACKTRACK_DETOUR', cell: escapeCell };
      if (botState.backtrackTicks === BACKTRACK_DURATION_TICKS - 1 && canDodge) {
        actions.dodge = true;
      }
    } else {
      // If everything around is blacklisted, clear blacklist and resume exploration.
      botState.blacklistedCells.clear();
      botState.backtrackTicks = 0;
    }
    return actions;
  }

  // 2. COMBAT mode (nearby or awake enemy).
  if (nearestEnemy && (nearestEnemy.dist <= COMBAT_ENGAGE_RADIUS || nearestEnemy.awake)) {
    botState.mode = 'COMBAT';
    const enemyCell = cellAt(sim.nav, nearestEnemy.x, nearestEnemy.z);
    botState.target = {
      x: nearestEnemy.x,
      z: nearestEnemy.z,
      label: `HOSTILE#${nearestEnemy.entityId}`,
      cell: enemyCell,
    };
    actions.aimX = nearestEnemy.x;
    actions.aimZ = nearestEnemy.z;

    // Reactive dodge against enemy strikes or incoming projectiles.
    const projThreat = findIncomingProjectileThreat(sim, px, pz);
    if (
      canDodge &&
      (projThreat || (nearestEnemy.windupOrStrike && nearestEnemy.dist <= DODGE_THREAT_RADIUS))
    ) {
      const tx = projThreat ? projThreat.x : nearestEnemy.x;
      const tz = projThreat ? projThreat.z : nearestEnemy.z;
      const dx = px - tx;
      const dz = pz - tz;
      const len = Math.hypot(dx, dz) || 1;
      // Sidestep perpendicular + slightly back to evade linear attacks.
      actions.moveX = (-dz / len) * 0.75 + (dx / len) * 0.66;
      actions.moveZ = (dx / len) * 0.75 + (dz / len) * 0.66;
      actions.dodge = true;
      return actions;
    }

    if (canAttackNow) {
      actions.attack = true;
      actions.skill1 = true;
      actions.skill2 = true;
      if (isRanged && nearestEnemy.dist < 3.6) {
        const dx = px - nearestEnemy.x;
        const dz = pz - nearestEnemy.z;
        const len = Math.hypot(dx, dz) || 1;
        actions.moveX = dx / len;
        actions.moveZ = dz / len;
      } else if (!isRanged && nearestEnemy.dist > attackRange * 0.72) {
        const dx = nearestEnemy.x - px;
        const dz = nearestEnemy.z - pz;
        const len = Math.hypot(dx, dz) || 1;
        actions.moveX = dx / len;
        actions.moveZ = dz / len;
      }
      return actions;
    }

    const steer = steerAlongPath(
      sim,
      px,
      pz,
      nearestEnemy.x,
      nearestEnemy.z,
      botState,
      enemyCell,
      floorHazards,
      hazardCells,
    );
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    // Prologue dash beat while advancing toward hostiles.
    if (sim.prologue && !sim.prologue.prologueCompleted && sim.prologue.step === 'dash' && canDodge) {
      actions.dodge = true;
    }
    return actions;
  }

  // 3. LOOT mode (floor gear/equipment drops).
  if (nearestItemDrop) {
    botState.mode = 'LOOT';
    const dropCell = cellAt(sim.nav, nearestItemDrop.x, nearestItemDrop.z);
    botState.target = {
      x: nearestItemDrop.x,
      z: nearestItemDrop.z,
      label: `DROP#${nearestItemDrop.entityId}`,
      cell: dropCell,
    };
    actions.aimX = nearestItemDrop.x;
    actions.aimZ = nearestItemDrop.z;
    if (nearestItemDrop.dist <= PICKUP_APPROACH_RADIUS) {
      actions.commands.push({ type: 'pickup_item', dropEntityId: nearestItemDrop.entityId });
    } else {
      const steer = steerAlongPath(
        sim,
        px,
        pz,
        nearestItemDrop.x,
        nearestItemDrop.z,
        botState,
        dropCell,
        floorHazards,
        hazardCells,
      );
      actions.moveX = steer.moveX;
      actions.moveZ = steer.moveZ;
    }
    return actions;
  }

  // 4. EXTRACT mode (exit portal open and not in hub).
  if (run.scene !== 'hub' && run.exitOpen) {
    botState.mode = 'EXTRACT';
    const ex = sim.level.exit.x;
    const ez = sim.level.exit.z;
    const exitCell = cellAt(sim.nav, ex, ez);
    botState.target = { x: ex, z: ez, label: 'EXIT_PORTAL', cell: exitCell };
    actions.aimX = ex;
    actions.aimZ = ez;
    const distToExit = Math.hypot(ex - px, ez - pz);
    if (run.nearStation === 'exit' || distToExit <= EXIT_APPROACH_RADIUS) {
      botState.interactToggle = !botState.interactToggle;
      actions.interact = botState.interactToggle;
      // Keep nudging gently toward exit center if not yet within nearStation.
      if (run.nearStation !== 'exit' && distToExit > 0.4) {
        actions.moveX = (ex - px) / distToExit;
        actions.moveZ = (ez - pz) / distToExit;
      }
    } else {
      const steer = steerAlongPath(sim, px, pz, ex, ez, botState, exitCell, floorHazards, hazardCells);
      actions.moveX = steer.moveX;
      actions.moveZ = steer.moveZ;
    }
    return actions;
  }

  // 5. Seek any remaining distant live enemy in the zone.
  if (nearestEnemy) {
    botState.mode = 'COMBAT';
    const enemyCell = cellAt(sim.nav, nearestEnemy.x, nearestEnemy.z);
    botState.target = {
      x: nearestEnemy.x,
      z: nearestEnemy.z,
      label: `SEEK_HOSTILE#${nearestEnemy.entityId}`,
      cell: enemyCell,
    };
    const steer = steerAlongPath(
      sim,
      px,
      pz,
      nearestEnemy.x,
      nearestEnemy.z,
      botState,
      enemyCell,
      floorHazards,
      hazardCells,
    );
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    actions.aimX = nearestEnemy.x;
    actions.aimZ = nearestEnemy.z;
    if (sim.prologue && !sim.prologue.prologueCompleted && sim.prologue.step === 'dash' && canDodge) {
      actions.dodge = true;
    }
    return actions;
  }

  // 6. EXPLORE mode: BFS to nearest unvisited walkable frontier cell.
  botState.mode = 'EXPLORE';
  let frontier = findNearestFrontier(
    sim.nav,
    playerCell,
    botState.visitedCells,
    botState.blacklistedCells,
    hazardCells,
  );
  if (!frontier && botState.blacklistedCells.size > 0) {
    botState.blacklistedCells.clear();
    frontier = findNearestFrontier(
      sim.nav,
      playerCell,
      botState.visitedCells,
      botState.blacklistedCells,
      hazardCells,
    );
  }
  if (frontier) {
    const fc = frontier.goalCell % sim.nav.w;
    const fr = (frontier.goalCell - fc) / sim.nav.w;
    const pt = hexToWorld(fc, fr, tmpWorld);
    botState.target = { x: pt.x, z: pt.z, label: `FRONTIER(${fc},${fr})`, cell: frontier.goalCell };
    botState.cachedPath = frontier.path;
    botState.cachedGoalCell = frontier.goalCell;
    botState.repathCooldown = 12;
    const steer = steerAlongPath(
      sim,
      px,
      pz,
      pt.x,
      pt.z,
      botState,
      frontier.goalCell,
      floorHazards,
      hazardCells,
    );
    actions.moveX = steer.moveX;
    actions.moveZ = steer.moveZ;
    actions.aimX = pt.x;
    actions.aimZ = pt.z;
    return actions;
  }

  // Fallback: head toward level exit coordinates.
  const ex = sim.level.exit.x;
  const ez = sim.level.exit.z;
  const exitCell = cellAt(sim.nav, ex, ez);
  botState.target = { x: ex, z: ez, label: 'EXIT_FALLBACK', cell: exitCell };
  const steer = steerAlongPath(sim, px, pz, ex, ez, botState, exitCell, floorHazards, hazardCells);
  actions.moveX = steer.moveX;
  actions.moveZ = steer.moveZ;
  actions.aimX = ex;
  actions.aimZ = ez;
  return actions;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function syncPrologueAfterStep(
  sim: Sim,
  bot: AutoplayBotState,
  prevX: number,
  prevZ: number,
  hadEquipCmd: boolean,
): void {
  if (!sim.prologue || sim.prologue.prologueCompleted) return;
  if (sim.prologue.step === 'move') {
    const pAfter = sim.world.queryFirst(Player, Position)?.get(Position);
    if (pAfter) {
      const moved = Math.hypot(pAfter.x - prevX, pAfter.z - prevZ);
      if (moved > 0) {
        bot.prologueDistanceMoved += moved;
        advancePrologueEvent(sim, { type: 'move', distanceMeters: bot.prologueDistanceMoved });
      }
    }
  }
  if (hadEquipCmd) {
    advancePrologueEvent(sim, { type: 'equip_item' });
  }
  for (const e of sim.events) {
    if (!sim.prologue || sim.prologue.prologueCompleted) break;
    if (e.type === 'dodge') {
      advancePrologueEvent(sim, { type: 'dash', count: 1 });
    } else if (e.type === 'hit' && !e.player && e.killed) {
      const prevStep = sim.prologue.step;
      const nextPr = advancePrologueEvent(sim, { type: 'defeat_hostile', count: 1 });
      if (prevStep !== 'pickup_and_equip' && nextPr.step === 'pickup_and_equip') {
        spawnPrologueGuaranteedWhiteDrop(sim, e.x, e.z);
      }
    } else if (e.type === 'pickup' && e.what === 'item') {
      advancePrologueEvent(sim, { type: 'pickup_item' });
    } else if (e.type === 'level' && e.scene === 'hub') {
      advancePrologueEvent(sim, { type: 'enter_hub' });
    }
  }
}

/**
 * Headless playthrough runner: steps `sim` with `stepAutoplayBot` until the zone exit is
 * reached (level transition) or `maxSteps` is hit. Deterministic per seed and initial state.
 */
export function runAutoplayZone(sim: Sim, options?: RunAutoplayZoneOptions): RunAutoplayZoneResult {
  const maxSteps = Math.max(1, options?.maxSteps ?? 3600);
  const bot = options?.botState ?? createAutoplayBotState();
  const initialRun = sim.world.get(Run);
  const startScene = initialRun?.scene ?? 'tenement';
  const startDepth = initialRun?.depth ?? 0;
  const startSectorsCleared = initialRun?.sectorsCleared ?? 0;

  let cleared = false;
  let steps = 0;

  for (let i = 0; i < maxSteps; i++) {
    const actions = stepAutoplayBot(sim, bot);
    const prologueActive = Boolean(sim.prologue && !sim.prologue.prologueCompleted);
    let prevX = 0;
    let prevZ = 0;
    let hadEquipCmd = false;
    if (prologueActive) {
      const pBefore = sim.world.queryFirst(Player, Position)?.get(Position);
      if (pBefore) {
        prevX = pBefore.x;
        prevZ = pBefore.z;
      }
      for (const cmd of actions.commands) {
        if (cmd.type === 'equip') hadEquipCmd = true;
      }
    }

    step(sim, actions);
    steps++;
    observeEvents(sim, bot);

    if (prologueActive) {
      syncPrologueAfterStep(sim, bot, prevX, prevZ, hadEquipCmd);
    }

    const r = sim.world.get(Run);
    const levelChanged = sim.events.some((ev) => ev.type === 'level');
    if (
      levelChanged ||
      (r && (r.scene !== startScene || r.depth !== startDepth || r.sectorsCleared > startSectorsCleared))
    ) {
      cleared = true;
      break;
    }
    if (r?.flow === 'dead') {
      break;
    }
  }

  const summary = summarize(sim);
  const hashPayload = JSON.stringify({
    summary,
    steps,
    kills: bot.kills,
    pickups: bot.pickups,
    finalMode: bot.mode,
    cleared,
  });

  return {
    cleared,
    steps,
    kills: bot.kills,
    pickups: bot.pickups,
    finalMode: bot.mode,
    summaryHash: fnv1aHex(hashPayload),
  };
}
