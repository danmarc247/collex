/**
 * Pure simulation system for 3–5 sequential one-way sub-levels (floors) per Sector Zone.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 * All floor counts, per-floor seeds, difficulty escalation curves, one-way descent seals,
 * and final-floor boss summon telegraphs advance deterministically in 1/60 s simulation steps.
 */

import {
  type BacktrackAttemptResult,
  type CreateSectorFloorDescentOptions,
  computeFloorDifficultyProfile,
  type DescendToNextFloorOptions,
  deriveFloorSeed,
  FINAL_FLOOR_ALERT,
  FLOOR_DESCENT_FOLEY_CUE,
  FLOOR_DESCENT_GATE_ALERT,
  type FloorTransitionDirection,
  resolveZoneFloorCount,
  type SectorFloorDescentEvent,
  type SectorFloorDescentHudSnapshot,
  type SectorFloorDescentState,
} from './floorDifficulty';
import {
  BOSS_SUMMON_ALERT_TEXT,
  computeClearancePct,
  createSectorClearanceState,
  findTrackedHostile,
  getSectorClearanceHudSnapshot,
  type HostileTrackingInput,
  type OnLocalBossDefeatedOptions,
  onHostileDefeated,
  onLocalBossDefeated,
  type SectorClearanceEvent,
  type SectorClearanceState,
  shouldRevealStragglerPings,
  stepSectorClearance,
  type WalkableTileCandidate,
  type WorldPoint,
} from './sectorClearance';

export {
  type BacktrackAttemptResult,
  type CreateSectorFloorDescentOptions,
  computeFloorDifficultyProfile,
  computeSector1PacingProfile,
  DEFAULT_SECTOR_FLOORS,
  type DescendToNextFloorOptions,
  deriveFloorSeed,
  FINAL_FLOOR_ALERT,
  FLOOR_DESCENT_FOLEY_CUE,
  FLOOR_DESCENT_GATE_ALERT,
  type FloorDifficultyProfile,
  type FloorTransitionDirection,
  MAX_SECTOR_FLOORS,
  MIN_SECTOR_FLOORS,
  resolveZoneFloorCount,
  SECTOR1_FIXED_FLOORS,
  type Sector1PacingProfile,
  type Sector1PacingZoneId,
  type SectorFloorDescentEvent,
  type SectorFloorDescentHudSnapshot,
  type SectorFloorDescentState,
  type SectorFloorStatus,
} from './floorDifficulty';

function recordNonFinalFloorHostileDefeat(
  clearance: SectorClearanceState,
  hostileId: number | string | undefined,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): void {
  if (playerPos) clearance.defaultPlayerPos = { x: playerPos.x, z: playerPos.z };
  if (walkableTiles && walkableTiles !== clearance.defaultWalkableTiles)
    clearance.defaultWalkableTiles = walkableTiles;

  if (hostileId !== undefined) {
    const target = findTrackedHostile(clearance, hostileId);
    if (target) {
      if (!target.alive) return;
      target.alive = false;
    }
    clearance.defeatedHostiles = Math.min(clearance.initialHostiles, clearance.defeatedHostiles + 1);
  } else {
    clearance.defeatedHostiles = Math.min(clearance.initialHostiles, clearance.defeatedHostiles + 1);
    for (const h of clearance.hostiles) {
      if (h.alive) {
        h.alive = false;
        break;
      }
    }
  }

  clearance.remainingHostiles = Math.max(0, clearance.initialHostiles - clearance.defeatedHostiles);
  clearance.clearancePct = computeClearancePct(clearance.initialHostiles, clearance.defeatedHostiles);
  clearance.stragglerPingsActive = shouldRevealStragglerPings(clearance.remainingHostiles);
  clearance.stragglerPings = clearance.stragglerPingsActive
    ? clearance.hostiles.filter((h) => h.alive).map((h) => ({ id: h.id, x: h.x, z: h.z }))
    : [];
}

function openDescentGate(state: SectorFloorDescentState): SectorFloorDescentEvent {
  state.descentGateOpen = true;
  state.floorStatus = 'descent_gate_open';
  state.hudAlert = FLOOR_DESCENT_GATE_ALERT;
  state.foleyCue = FLOOR_DESCENT_FOLEY_CUE;

  state.activeClearance.sectorCleared = true;
  state.activeClearance.hudAlert = FLOOR_DESCENT_GATE_ALERT;
  state.activeClearance.foleyCue = FLOOR_DESCENT_FOLEY_CUE;

  const ev: SectorFloorDescentEvent = {
    type: 'floorDescentGateOpened',
    tick: state.tick,
    floorIndex: state.currentFloor,
    nextFloorIndex: state.currentFloor + 1,
    totalFloors: state.totalFloors,
    alert: FLOOR_DESCENT_GATE_ALERT,
    foleyCue: FLOOR_DESCENT_FOLEY_CUE,
  };
  return ev;
}

function toFinalFloorTelegraphEvent(
  state: SectorFloorDescentState,
  clearanceEvent: SectorClearanceEvent,
): SectorFloorDescentEvent | null {
  if (clearanceEvent.type !== 'sectorCleared') return null;
  state.floorStatus = 'boss_telegraphing';
  state.hudAlert = clearanceEvent.hudAlert;
  state.foleyCue = clearanceEvent.foleyCue;
  return {
    type: 'finalFloorBossTelegraphStarted',
    tick: state.tick,
    floorIndex: state.currentFloor,
    totalFloors: state.totalFloors,
    alert: clearanceEvent.hudAlert,
    foleyCue: clearanceEvent.foleyCue,
    telegraphSteps: clearanceEvent.telegraphSteps,
    spawnTile: clearanceEvent.spawnTile,
    clearanceEvent,
  };
}

/**
 * Creates a sequential one-way floor descent state starting on Floor 1.
 * Guarantees `sealedFloors` is empty and both descent and extraction gates start locked.
 */
export function createSectorFloorDescent(options: CreateSectorFloorDescentOptions): SectorFloorDescentState {
  const totalFloors = resolveZoneFloorCount(options.zoneSeed, options.zoneId, options.totalFloors);
  const rawInitialFloor = options.initialFloor ?? 1;
  const currentFloor = Number.isFinite(rawInitialFloor)
    ? Math.max(1, Math.min(totalFloors, Math.floor(rawInitialFloor)))
    : 1;
  const currentFloorSeed = deriveFloorSeed(options.zoneSeed, currentFloor);
  const sealedFloors = Array.from({ length: currentFloor - 1 }, (_, idx) => idx + 1);
  const difficultyProfile = computeFloorDifficultyProfile(currentFloor, totalFloors, options.zoneId);
  const telegraphSteps = options.telegraphSteps ?? 120;
  const isFinalFloor = currentFloor === totalFloors;

  const activeClearance = createSectorClearanceState({
    initialHostiles: options.initialHostiles,
    hostiles: options.hostiles,
    playerPos: options.playerPos,
    walkableTiles: options.walkableTiles,
    telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM,
  });

  return {
    zoneId: options.zoneId,
    tilesetId: options.tilesetId ?? options.zoneId,
    zoneSeed: options.zoneSeed,
    totalFloors,
    currentFloor,
    currentFloorSeed,
    sealedFloors,
    floorStatus: 'clearing',
    descentGateOpen: false,
    extractionGateOpen: false,
    activeClearance,
    totalHostilesDefeatedAcrossFloors: 0,
    tick: 0,
    hudAlert: isFinalFloor ? FINAL_FLOOR_ALERT : null,
    foleyCue: null,
    difficultyProfile,
    telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM,
    events: [],
  };
}

/**
 * Marks a hostile defeated on the current floor.
 * - Non-final floors open the one-way Descent Gate at 0 remaining hostiles without summoning a boss.
 * - The final floor delegates to `sectorClearance` to begin the local boss summon telegraph.
 */
export function onFloorHostileDefeated(
  state: SectorFloorDescentState,
  hostileId?: number | string,
  playerPos?: WorldPoint,
  walkableTiles?: readonly WalkableTileCandidate[],
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (state.floorStatus !== 'clearing') {
    return state.events;
  }

  const prevDefeated = state.activeClearance.defeatedHostiles;
  const isFinalFloor = state.currentFloor === state.totalFloors;

  if (!isFinalFloor) {
    recordNonFinalFloorHostileDefeat(state.activeClearance, hostileId, playerPos, walkableTiles);
    const defeatedDelta = Math.max(0, state.activeClearance.defeatedHostiles - prevDefeated);
    state.totalHostilesDefeatedAcrossFloors += defeatedDelta;

    if (state.activeClearance.remainingHostiles === 0) {
      state.events = [openDescentGate(state)];
    }
    return state.events;
  }

  const clearanceEvents = onHostileDefeated(state.activeClearance, {
    hostileId,
    playerPos,
    walkableTiles,
  });
  const defeatedDelta = Math.max(0, state.activeClearance.defeatedHostiles - prevDefeated);
  state.totalHostilesDefeatedAcrossFloors += defeatedDelta;

  const emitted: SectorFloorDescentEvent[] = [];
  for (const ce of clearanceEvents) {
    const wrapped = toFinalFloorTelegraphEvent(state, ce);
    if (wrapped) emitted.push(wrapped);
  }
  state.events = emitted;
  return state.events;
}

/**
 * Advances simulation ticks deterministically.
 * On the final floor, delegates each tick to `stepSectorClearance` to drive
 * `boss_telegraphing -> boss_active`.
 */
export function stepSectorFloorDescent(
  state: SectorFloorDescentState,
  steps = 1,
): readonly SectorFloorDescentEvent[] {
  const count = Math.max(0, Math.floor(steps));
  const emitted: SectorFloorDescentEvent[] = [];
  const isFinalFloor = state.currentFloor === state.totalFloors;

  for (let i = 0; i < count; i++) {
    state.tick += 1;

    if (!isFinalFloor) {
      state.activeClearance.tick += 1;
      if (state.floorStatus === 'clearing' && state.activeClearance.remainingHostiles === 0) {
        emitted.push(openDescentGate(state));
      }
      continue;
    }

    const clearanceEvents = stepSectorClearance(state.activeClearance);
    for (const ce of clearanceEvents) {
      if (ce.type === 'sectorCleared') {
        const wrapped = toFinalFloorTelegraphEvent(state, ce);
        if (wrapped) emitted.push(wrapped);
      } else if (ce.type === 'localBossSummoned') {
        state.floorStatus = 'boss_active';
        state.hudAlert = null;
        state.foleyCue = null;
        emitted.push({
          type: 'finalFloorBossSummoned',
          tick: state.tick,
          floorIndex: state.currentFloor,
          totalFloors: state.totalFloors,
          spawnTile: ce.spawnTile,
          clearanceEvent: ce,
        });
      }
    }
  }

  state.events = emitted;
  return state.events;
}

/**
 * Advances one-way through the open Descent Gate to the next floor.
 * Blocked (returns `[]` without mutating floor state) when `descentGateOpen === false`
 * or already on the final floor.
 */
export function descendToNextFloor(
  state: SectorFloorDescentState,
  nextFloorHostiles: readonly HostileTrackingInput[] | number,
  options: DescendToNextFloorOptions = {},
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (!state.descentGateOpen || state.currentFloor >= state.totalFloors) {
    return state.events;
  }

  const fromFloor = state.currentFloor;
  const toFloor = fromFloor + 1;
  state.sealedFloors = [...state.sealedFloors, fromFloor];
  state.currentFloor = toFloor;
  state.currentFloorSeed = deriveFloorSeed(state.zoneSeed, toFloor);
  state.descentGateOpen = false;
  state.floorStatus = 'clearing';
  state.difficultyProfile = computeFloorDifficultyProfile(toFloor, state.totalFloors, state.zoneId);

  const isFinalFloor = toFloor === state.totalFloors;
  state.hudAlert = isFinalFloor ? FINAL_FLOOR_ALERT : null;
  state.foleyCue = null;

  const clearanceHostileArgs =
    typeof nextFloorHostiles === 'number'
      ? { initialHostiles: nextFloorHostiles }
      : { hostiles: nextFloorHostiles };

  state.activeClearance = createSectorClearanceState({
    ...clearanceHostileArgs,
    playerPos: options.playerPos ?? state.activeClearance.defaultPlayerPos,
    walkableTiles: options.walkableTiles ?? state.activeClearance.defaultWalkableTiles,
    telegraphSteps: options.telegraphSteps ?? state.telegraphSteps,
    minSpawnDistanceM: options.minSpawnDistanceM ?? state.minSpawnDistanceM,
  });
  state.activeClearance.tick = state.tick;

  const transitionDirection: FloorTransitionDirection = toFloor % 2 === 0 ? 'cw' : 'ccw';
  const ev: SectorFloorDescentEvent = {
    type: 'floorDescended',
    tick: state.tick,
    fromFloor,
    toFloor,
    totalFloors: state.totalFloors,
    floorSeed: state.currentFloorSeed,
    tilesetId: state.tilesetId,
    sealedFloors: [...state.sealedFloors],
    transitionDirection,
    difficultyProfile: state.difficultyProfile,
  };
  state.events = [ev];
  return state.events;
}

/**
 * Enforces strict one-way descent: any attempt to backtrack to an earlier floor
 * (`targetFloor < state.currentFloor`) is always rejected with `NO_BACKTRACKING_SEALED_FLOOR`.
 */
export function attemptBacktrackToFloor(
  state: SectorFloorDescentState,
  targetFloor: number,
): BacktrackAttemptResult {
  if (targetFloor < state.currentFloor) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: state.currentFloor,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    };
  }

  if (targetFloor > state.currentFloor) {
    return {
      allowed: false,
      targetFloor,
      currentFloor: state.currentFloor,
      reason: 'FLOOR_NOT_REACHED',
    };
  }

  return {
    allowed: true,
    targetFloor,
    currentFloor: state.currentFloor,
    reason: null,
  };
}

/**
 * Resolves final-floor local boss defeat, unlocking the Zone Extraction Gate.
 * Only valid on the final floor when `floorStatus === 'boss_active'`.
 */
export function onFinalFloorBossDefeated(
  state: SectorFloorDescentState,
  options: OnLocalBossDefeatedOptions = {},
): readonly SectorFloorDescentEvent[] {
  state.events = [];
  if (state.currentFloor !== state.totalFloors || state.floorStatus !== 'boss_active') {
    return state.events;
  }

  const clearanceEvents = onLocalBossDefeated(state.activeClearance, options);
  if (clearanceEvents.length === 0) {
    return state.events;
  }

  state.floorStatus = 'zone_cleared';
  state.extractionGateOpen = true;
  state.hudAlert = null;
  state.foleyCue = null;

  const ev: SectorFloorDescentEvent = {
    type: 'zoneBossDefeatedAndExtractionUnlocked',
    tick: state.tick,
    floorIndex: state.currentFloor,
    totalFloors: state.totalFloors,
    extractionGateOpen: true,
    guaranteedBossLoot: state.activeClearance.bossLootPayout,
    clearanceEvents,
  };
  state.events = [ev];
  return state.events;
}

/**
 * Returns a compact, read-only HUD snapshot combining floor descent and active floor clearance state.
 */
export function getSectorFloorDescentHudSnapshot(
  state: SectorFloorDescentState,
): SectorFloorDescentHudSnapshot {
  const isFinalFloor = state.currentFloor === state.totalFloors;
  const floorLabel = `FLOOR ${state.currentFloor}/${state.totalFloors}`;

  let statusBanner: string;
  switch (state.floorStatus) {
    case 'descent_gate_open':
      statusBanner = FLOOR_DESCENT_GATE_ALERT;
      break;
    case 'boss_telegraphing':
      statusBanner = state.activeClearance.hudAlert ?? BOSS_SUMMON_ALERT_TEXT;
      break;
    case 'boss_active':
      statusBanner = 'LOCAL BOSS ACTIVE — ELIMINATE TO EXTRACT';
      break;
    case 'zone_cleared':
      statusBanner = 'ZONE CLEARED — EXTRACTION GATE OPEN';
      break;
    default:
      statusBanner = isFinalFloor ? FINAL_FLOOR_ALERT : `${floorLabel} — CLEAR HOSTILES`;
      break;
  }

  return {
    currentFloor: state.currentFloor,
    totalFloors: state.totalFloors,
    isFinalFloor,
    floorLabel,
    statusBanner,
    descentGateOpen: state.descentGateOpen,
    extractionGateOpen: state.extractionGateOpen,
    sealedFloorsCount: state.sealedFloors.length,
    clearance: getSectorClearanceHudSnapshot(state.activeClearance),
  };
}
