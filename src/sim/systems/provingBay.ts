/**
 * Pure headless Ballistics & Calibration Proving Bay (`src/sim/systems/provingBay.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG)
 * fixed-step (`1/60 s`) simulation for Outpost-04 (`projection_sanctuary`):
 *  - 3 selectable target configurations: `single_standin`, `three_pack_cluster`, `armored_elite`.
 *  - Auto-reset dummy HP, shield, and ailment stacks after `180` idle steps (`3 s` at 60 Hz)
 *    or instantly via console `resetProvingBay()` / `selectProvingMode()`.
 *  - Live combat telemetry tracker: rolling 5-second (`300`-step) DPS interval, peak crit,
 *    total hits, and active ailment buildup / procs.
 *  - Zero-penalty bay flags: no stimpack consumption, no death or scrip loss inside the
 *    bay (restoring full HP at the bay entrance on fatal load), and rapid energy restoration
 *    upon stepping out of the bay.
 */
import type { SimEvent } from '../events';
import { HEX_DIRS, hexToWorld, worldToHex } from '../hex';
import { type Level, Tile } from '../level/schema';

const FIXED_STEP_S = 1 / 60;

export const PROVING_MODES = ['single_standin', 'three_pack_cluster', 'armored_elite'] as const;

export type ProvingMode = (typeof PROVING_MODES)[number];

export const PROVING_AILMENTS = ['stagger', 'shock', 'burn', 'corrosive', 'cryo'] as const;

export type ProvingAilment = (typeof PROVING_AILMENTS)[number];

export const PROVING_BAY_CONSTANTS = {
  fixedStepS: FIXED_STEP_S,
  idleResetSteps: 180,
  dpsWindowSteps: 300,
  dpsWindowSeconds: 5,
  hitFlashSteps: 6,
  ailmentProcThreshold: 100,
  ailmentProcDurationSteps: 180,
  rapidEnergyRestorePerSecond: 120,
  rapidEnergyRestorePerStep: 120 * FIXED_STEP_S,
  defaultCenter: Object.freeze({ x: 32.5, z: 10.5 }),
  defaultHalfExtents: Object.freeze({ x: 4.0, z: 4.0 }),
  defaultEntrance: Object.freeze({ x: 28.5, z: 10.5 }),
} as const;

export interface ProvingVec2 {
  readonly x: number;
  readonly z: number;
}

export interface ProvingBayBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ProvingTargetSpec {
  readonly mode: ProvingMode;
  readonly label: string;
  readonly count: number;
  readonly elite: boolean;
  readonly maxHp: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  readonly radius: number;
  readonly offsets: readonly ProvingVec2[];
}

export const PROVING_MODE_SPECS: Readonly<Record<ProvingMode, ProvingTargetSpec>> = Object.freeze({
  single_standin: Object.freeze({
    mode: 'single_standin',
    label: 'Single Stand-In',
    count: 1,
    elite: false,
    maxHp: 1000,
    maxShield: 0,
    armor: 0,
    damageReduction: 0,
    ailmentResistance: 0,
    staggerResist: 1,
    radius: 0.4,
    offsets: Object.freeze([Object.freeze({ x: 0, z: 0 })]),
  }),
  three_pack_cluster: Object.freeze({
    mode: 'three_pack_cluster',
    label: 'Three-Pack Cluster',
    count: 3,
    elite: false,
    maxHp: 600,
    maxShield: 100,
    armor: 10,
    damageReduction: 0.05,
    ailmentResistance: 0.1,
    staggerResist: 1,
    radius: 0.4,
    offsets: Object.freeze([
      Object.freeze({ x: 0, z: -1.4 }),
      Object.freeze({ x: -1.4, z: 1.1 }),
      Object.freeze({ x: 1.4, z: 1.1 }),
    ]),
  }),
  armored_elite: Object.freeze({
    mode: 'armored_elite',
    label: 'Armored Elite',
    count: 1,
    elite: true,
    maxHp: 2400,
    maxShield: 600,
    armor: 50,
    damageReduction: 0.35,
    ailmentResistance: 0.5,
    staggerResist: 3,
    radius: 0.56,
    offsets: Object.freeze([Object.freeze({ x: 0, z: 0 })]),
  }),
});

export interface ProvingTarget {
  readonly id: string;
  readonly entityId: number;
  readonly index: number;
  readonly mode: ProvingMode;
  readonly elite: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hp: number;
  readonly maxHp: number;
  shield: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  hitFlashSteps: number;
  lastHitTick: number;
  defeated: boolean;
  ailmentBuildup: Record<ProvingAilment, number>;
  ailmentActiveSteps: Record<ProvingAilment, number>;
  ailmentProcs: Record<ProvingAilment, number>;
}

export interface ProvingDamageSample {
  readonly tick: number;
  readonly amount: number;
  readonly crit: boolean;
  readonly targetId: string;
}

export interface ProvingTelemetry {
  readonly rollingDps: number;
  readonly windowDamage: number;
  readonly peakCrit: number;
  readonly totalHits: number;
  readonly totalCritHits: number;
  readonly totalDamage: number;
  readonly activeAilments: readonly ProvingAilment[];
  readonly ailmentBuildup: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentProcs: Readonly<Record<ProvingAilment, number>>;
  readonly totalAilmentProcs: number;
}

export interface ProvingBaySafetyFlags {
  readonly inBay: boolean;
  readonly noStimConsumption: boolean;
  readonly noDeathPenalty: boolean;
  readonly noScripLoss: boolean;
  readonly rapidEnergyRestore: boolean;
}

export type ProvingResetReason = 'idle_timeout' | 'console_reset' | 'mode_change';

export type ProvingSafetyReason = 'fatal_hp_prevented' | 'stim_preserved' | 'energy_restored';

export type ProvingBayEvent =
  | {
      readonly type: 'provingModeChanged';
      readonly tick: number;
      readonly mode: ProvingMode;
      readonly targetCount: number;
    }
  | {
      readonly type: 'provingHit';
      readonly tick: number;
      readonly targetId: string;
      readonly amount: number;
      readonly shieldAbsorbed: number;
      readonly hpDamage: number;
      readonly crit: boolean;
      readonly killed: boolean;
    }
  | {
      readonly type: 'provingAilmentProc';
      readonly tick: number;
      readonly targetId: string;
      readonly ailment: ProvingAilment;
      readonly procCount: number;
    }
  | {
      readonly type: 'provingReset';
      readonly tick: number;
      readonly reason: ProvingResetReason;
      readonly mode: ProvingMode;
    }
  | {
      readonly type: 'provingTelemetry';
      readonly tick: number;
      readonly mode: ProvingMode;
      readonly rollingDps: number;
      readonly peakCrit: number;
      readonly totalHits: number;
      readonly totalAilmentProcs: number;
      readonly activeAilments: readonly ProvingAilment[];
    }
  | {
      readonly type: 'provingSafetyTrigger';
      readonly tick: number;
      readonly reason: ProvingSafetyReason;
    };

export interface ProvingBayOptions {
  readonly seed?: number;
  readonly initialMode?: ProvingMode;
  readonly center?: ProvingVec2;
  readonly halfExtents?: ProvingVec2;
  readonly entrance?: ProvingVec2;
  readonly bounds?: ProvingBayBounds;
}

export interface ProvingBayState {
  readonly seed: number;
  tick: number;
  mode: ProvingMode;
  readonly center: ProvingVec2;
  readonly bounds: ProvingBayBounds;
  readonly entrance: ProvingVec2;
  targets: ProvingTarget[];
  idleSteps: number;
  damageSamples: ProvingDamageSample[];
  peakCrit: number;
  totalHits: number;
  totalCritHits: number;
  totalDamage: number;
  ailmentProcs: Record<ProvingAilment, number>;
  totalAilmentProcs: number;
  wasInsideBay: boolean;
  rapidEnergyRestore: boolean;
  safety: ProvingBaySafetyFlags;
  pendingEvents: ProvingBayEvent[];
  events: ProvingBayEvent[];
}

export interface ProvingHitInput {
  readonly amount: number;
  readonly crit?: boolean;
  readonly critMult?: number;
  readonly ignoreArmor?: boolean;
  readonly ailments?: Partial<Record<ProvingAilment, number>>;
}

export interface ProvingHitResult {
  readonly targetId: string;
  readonly effectiveDamage: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly crit: boolean;
  readonly killed: boolean;
  readonly proccedAilments: readonly ProvingAilment[];
  readonly telemetry: ProvingTelemetry;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingPlayerInput {
  readonly x: number;
  readonly z: number;
  readonly energy?: number;
  readonly energyMax?: number;
}

export interface ProvingStepInput {
  readonly player?: ProvingPlayerInput;
  readonly hits?: ReadonlyArray<{ readonly targetId: string; readonly hit: ProvingHitInput }>;
}

export interface ProvingStepResult {
  readonly tick: number;
  readonly mode: ProvingMode;
  readonly resetTriggered: boolean;
  readonly telemetry: ProvingTelemetry;
  readonly safety: ProvingBaySafetyFlags;
  readonly playerEnergy: number | null;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingPlayerState {
  readonly x: number;
  readonly z: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly scrip: number;
  readonly stims: number;
  readonly dead: boolean;
}

export interface ProvingPlayerDamageResult {
  readonly player: ProvingPlayerState;
  readonly damageTaken: number;
  readonly deathPrevented: boolean;
  readonly scripLost: number;
  readonly teleportedToEntrance: boolean;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingStimResult {
  readonly player: ProvingPlayerState;
  readonly used: boolean;
  readonly consumed: boolean;
  readonly healed: number;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingTargetSnapshot {
  readonly id: string;
  readonly entityId: number;
  readonly index: number;
  readonly mode: ProvingMode;
  readonly elite: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  readonly hitFlashSteps: number;
  readonly hitFlashIntensity: number;
  readonly lastHitTick: number;
  readonly defeated: boolean;
  readonly ailmentBuildup: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentActiveSteps: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentProcs: Readonly<Record<ProvingAilment, number>>;
}

export interface ProvingBaySnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly mode: ProvingMode;
  readonly idleSteps: number;
  readonly idleResetSteps: number;
  readonly center: ProvingVec2;
  readonly bounds: ProvingBayBounds;
  readonly entrance: ProvingVec2;
  readonly targets: readonly ProvingTargetSnapshot[];
  readonly telemetry: ProvingTelemetry;
  readonly safety: ProvingBaySafetyFlags;
}

function emptyAilmentRecord(): Record<ProvingAilment, number> {
  return {
    stagger: 0,
    shock: 0,
    burn: 0,
    corrosive: 0,
    cryo: 0,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function spawnTargetsForMode(mode: ProvingMode, center: ProvingVec2): ProvingTarget[] {
  const spec = PROVING_MODE_SPECS[mode];
  return spec.offsets.map((offset, index) => ({
    id: `proving-${mode}-${index}`,
    entityId: 1000 + index,
    index,
    mode,
    elite: spec.elite,
    x: round2(center.x + offset.x),
    z: round2(center.z + offset.z),
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    shield: spec.maxShield,
    maxShield: spec.maxShield,
    armor: spec.armor,
    damageReduction: spec.damageReduction,
    ailmentResistance: spec.ailmentResistance,
    staggerResist: spec.staggerResist,
    hitFlashSteps: 0,
    lastHitTick: -1,
    defeated: false,
    ailmentBuildup: emptyAilmentRecord(),
    ailmentActiveSteps: emptyAilmentRecord(),
    ailmentProcs: emptyAilmentRecord(),
  }));
}

function buildSafetyFlags(inBay: boolean, rapidEnergyRestore: boolean): ProvingBaySafetyFlags {
  return Object.freeze({
    inBay,
    noStimConsumption: inBay,
    noDeathPenalty: inBay,
    noScripLoss: inBay,
    rapidEnergyRestore,
  });
}

function pruneRollingWindow(bay: ProvingBayState): void {
  const cutoff = bay.tick - PROVING_BAY_CONSTANTS.dpsWindowSteps;
  while (bay.damageSamples.length > 0) {
    const oldest = bay.damageSamples[0];
    if (!oldest || oldest.tick > cutoff) break;
    bay.damageSamples.shift();
  }
}

function isAnyTargetDirty(bay: ProvingBayState): boolean {
  for (const target of bay.targets) {
    if (target.hp < target.maxHp || target.shield < target.maxShield || target.defeated) {
      return true;
    }
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentBuildup[ailment] > 0 || target.ailmentActiveSteps[ailment] > 0) {
        return true;
      }
    }
  }
  return false;
}

function restoreTarget(target: ProvingTarget): void {
  target.hp = target.maxHp;
  target.shield = target.maxShield;
  target.hitFlashSteps = 0;
  target.defeated = false;
  for (const ailment of PROVING_AILMENTS) {
    target.ailmentBuildup[ailment] = 0;
    target.ailmentActiveSteps[ailment] = 0;
  }
}

function clearTelemetryCounters(bay: ProvingBayState): void {
  bay.damageSamples = [];
  bay.peakCrit = 0;
  bay.totalHits = 0;
  bay.totalCritHits = 0;
  bay.totalDamage = 0;
  bay.ailmentProcs = emptyAilmentRecord();
  bay.totalAilmentProcs = 0;
}

function pushEvent(bay: ProvingBayState, event: ProvingBayEvent): void {
  bay.pendingEvents.push(event);
  bay.events.push(event);
}

function emitTelemetryEvent(bay: ProvingBayState, telemetry: ProvingTelemetry): ProvingBayEvent {
  return {
    type: 'provingTelemetry',
    tick: bay.tick,
    mode: bay.mode,
    rollingDps: telemetry.rollingDps,
    peakCrit: telemetry.peakCrit,
    totalHits: telemetry.totalHits,
    totalAilmentProcs: telemetry.totalAilmentProcs,
    activeAilments: telemetry.activeAilments,
  };
}

/** Creates a deterministic Proving Bay simulation state. */
export function createProvingBay(options?: ProvingBayOptions): ProvingBayState {
  const mode = options?.initialMode ?? 'single_standin';
  const center = options?.center
    ? Object.freeze({ x: options.center.x, z: options.center.z })
    : PROVING_BAY_CONSTANTS.defaultCenter;
  const half = options?.halfExtents ?? PROVING_BAY_CONSTANTS.defaultHalfExtents;
  const bounds: ProvingBayBounds = options?.bounds
    ? Object.freeze({ ...options.bounds })
    : Object.freeze({
        minX: center.x - half.x,
        maxX: center.x + half.x,
        minZ: center.z - half.z,
        maxZ: center.z + half.z,
      });
  const entrance = options?.entrance
    ? Object.freeze({ x: options.entrance.x, z: options.entrance.z })
    : options?.center || options?.bounds
      ? Object.freeze({ x: bounds.minX, z: (bounds.minZ + bounds.maxZ) / 2 })
      : PROVING_BAY_CONSTANTS.defaultEntrance;

  return {
    seed: (options?.seed ?? 1) | 0,
    tick: 0,
    mode,
    center,
    bounds,
    entrance,
    targets: spawnTargetsForMode(mode, center),
    idleSteps: 0,
    damageSamples: [],
    peakCrit: 0,
    totalHits: 0,
    totalCritHits: 0,
    totalDamage: 0,
    ailmentProcs: emptyAilmentRecord(),
    totalAilmentProcs: 0,
    wasInsideBay: false,
    rapidEnergyRestore: false,
    safety: buildSafetyFlags(false, false),
    pendingEvents: [],
    events: [],
  };
}

/** Checks whether a world coordinate `(x, z)` lies inside the Proving Bay safety zone. */
export function isInsideProvingBay(bay: ProvingBayState, x: number, z: number): boolean {
  return x >= bay.bounds.minX && x <= bay.bounds.maxX && z >= bay.bounds.minZ && z <= bay.bounds.maxZ;
}

/** Computes a deeply frozen live telemetry snapshot from the proving bay state. */
export function getProvingTelemetry(bay: ProvingBayState): ProvingTelemetry {
  pruneRollingWindow(bay);
  let windowDamage = 0;
  for (const sample of bay.damageSamples) {
    windowDamage += sample.amount;
  }
  windowDamage = round1(windowDamage);
  const rollingDps = round2(windowDamage / PROVING_BAY_CONSTANTS.dpsWindowSeconds);

  const buildup = emptyAilmentRecord();
  const activeSet = new Set<ProvingAilment>();
  for (const target of bay.targets) {
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentBuildup[ailment] > buildup[ailment]) {
        buildup[ailment] = round1(target.ailmentBuildup[ailment]);
      }
      if (target.ailmentActiveSteps[ailment] > 0) {
        activeSet.add(ailment);
      }
    }
  }

  return Object.freeze({
    rollingDps,
    windowDamage,
    peakCrit: bay.peakCrit,
    totalHits: bay.totalHits,
    totalCritHits: bay.totalCritHits,
    totalDamage: round1(bay.totalDamage),
    activeAilments: Object.freeze([...activeSet]),
    ailmentBuildup: Object.freeze(buildup),
    ailmentProcs: Object.freeze({ ...bay.ailmentProcs }),
    totalAilmentProcs: bay.totalAilmentProcs,
  });
}

/** Selects one of the 3 proving configurations and immediately spawns fresh targets. */
export function selectProvingMode(
  bay: ProvingBayState,
  mode: ProvingMode,
  simEvents?: SimEvent[],
): readonly ProvingBayEvent[] {
  bay.mode = mode;
  bay.targets = spawnTargetsForMode(mode, bay.center);
  bay.idleSteps = 0;
  clearTelemetryCounters(bay);

  const modeEv: ProvingBayEvent = {
    type: 'provingModeChanged',
    tick: bay.tick,
    mode,
    targetCount: bay.targets.length,
  };
  const resetEv: ProvingBayEvent = {
    type: 'provingReset',
    tick: bay.tick,
    reason: 'mode_change',
    mode,
  };
  const telEv = emitTelemetryEvent(bay, getProvingTelemetry(bay));
  pushEvent(bay, modeEv);
  pushEvent(bay, resetEv);
  pushEvent(bay, telEv);

  if (simEvents) {
    simEvents.push({
      type: 'bark',
      speaker: 'PROVING-04',
      line: `Calibration array configured: ${PROVING_MODE_SPECS[mode].label}.`,
    });
  }

  return [modeEv, resetEv, telEv];
}

/** Alias for `selectProvingMode`. */
export const setProvingMode = selectProvingMode;

/**
 * Resolves a walkable hub courtyard world coordinate for the Ballistics Proving Bay
 * target array without colliding with walls, solid props, stations, or K-04's spawn.
 */
export function resolveProvingBayCenter(level: Level): { x: number; z: number } {
  const { w, h, tiles } = level;
  if (w <= 0 || h <= 0 || tiles.length < w * h) {
    return { x: round2(level.start.x + 3), z: round2(level.start.z) };
  }

  const blocked = new Uint8Array(w * h);
  const hexTmp = { col: 0, row: 0 };
  for (let i = 0; i < level.props.length; i++) {
    const p = level.props[i];
    if (!p?.solid) continue;
    worldToHex(p.x, p.z, hexTmp);
    if (hexTmp.col >= 0 && hexTmp.row >= 0 && hexTmp.col < w && hexTmp.row < h) {
      blocked[hexTmp.row * w + hexTmp.col] = 1;
    }
  }

  const worldTmp = { x: 0, z: 0 };
  const isClearCell = (col: number, row: number): boolean => {
    if (col < 0 || row < 0 || col >= w || row >= h) return false;
    const idx = row * w + col;
    if (tiles[idx] !== Tile.FLOOR || blocked[idx] === 1) return false;
    hexToWorld(col, row, worldTmp);
    const dxStart = worldTmp.x - level.start.x;
    const dzStart = worldTmp.z - level.start.z;
    if (dxStart * dxStart + dzStart * dzStart < 4.0) return false;
    for (let i = 0; i < level.stations.length; i++) {
      const st = level.stations[i];
      if (!st) continue;
      const dx = worldTmp.x - st.x;
      const dz = worldTmp.z - st.z;
      if (dx * dx + dz * dz < 2.25) return false;
    }
    return true;
  };

  const countOpenNeighbors = (col: number, row: number): number => {
    const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
    let open = 0;
    for (let d = 0; d < 6; d++) {
      const [dc, dr] = dirs[d] as readonly [number, number];
      const nc = col + dc;
      const nr = row + dr;
      if (nc >= 0 && nr >= 0 && nc < w && nr < h) {
        const idx = nr * w + nc;
        if (tiles[idx] === Tile.FLOOR && blocked[idx] === 0) open++;
      }
    }
    return open;
  };

  const defCol = Math.floor(PROVING_BAY_CONSTANTS.defaultCenter.x);
  const defRow = Math.floor(PROVING_BAY_CONSTANTS.defaultCenter.z);
  const defWorld = hexToWorld(defCol, defRow);
  if (isClearCell(defCol, defRow) && countOpenNeighbors(defCol, defRow) >= 4) {
    return { x: round2(defWorld.x), z: round2(defWorld.z) };
  }

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestX = level.start.x + 3;
  let bestZ = level.start.z;
  let found = false;
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      if (!isClearCell(col, row)) continue;
      const open = countOpenNeighbors(col, row);
      hexToWorld(col, row, worldTmp);
      const distDef = Math.hypot(worldTmp.x - defWorld.x, worldTmp.z - defWorld.z);
      const distStart = Math.hypot(worldTmp.x - level.start.x, worldTmp.z - level.start.z);
      const startPenalty = distStart > 14 ? (distStart - 14) * 0.5 : 0;
      const score = open * 10 - distDef - startPenalty;
      if (!found || score > bestScore) {
        found = true;
        bestScore = score;
        bestX = worldTmp.x;
        bestZ = worldTmp.z;
      }
    }
  }
  return { x: round2(bestX), z: round2(bestZ) };
}

/**
 * Instantly resets proving bay targets (full HP, full shield, cleared ailments, zero idle timer).
 * Clears telemetry counters by default unless `preserveTelemetry` is true.
 */
export function resetProvingBay(
  bay: ProvingBayState,
  options?: { readonly preserveTelemetry?: boolean },
  simEvents?: SimEvent[],
): readonly ProvingBayEvent[] {
  for (const target of bay.targets) {
    restoreTarget(target);
  }
  bay.idleSteps = 0;
  if (!options?.preserveTelemetry) {
    clearTelemetryCounters(bay);
  }

  const resetEv: ProvingBayEvent = {
    type: 'provingReset',
    tick: bay.tick,
    reason: 'console_reset',
    mode: bay.mode,
  };
  const telEv = emitTelemetryEvent(bay, getProvingTelemetry(bay));
  pushEvent(bay, resetEv);
  pushEvent(bay, telEv);

  if (simEvents) {
    simEvents.push({
      type: 'bark',
      speaker: 'PROVING-04',
      line: 'Proving targets recalibrated to baseline integrity.',
    });
  }

  return [resetEv, telEv];
}

/**
 * Applies a player hit and optional ailment buildup to a proving bay target.
 * Updates rolling 5s DPS, peak crit, total hits, hit-flash timer (6 ticks), and resets the idle timer.
 */
export function damageProvingTarget(
  bay: ProvingBayState,
  targetId: string,
  input: ProvingHitInput,
  simEvents?: SimEvent[],
): ProvingHitResult {
  const target = bay.targets.find((t) => t.id === targetId);
  if (!target) {
    throw new Error(`Unknown proving target: ${targetId}`);
  }

  const crit = Boolean(input.crit);
  const critMult = crit && input.critMult !== undefined ? Math.max(1, input.critMult) : 1;
  const rawIncoming = Math.max(0, input.amount) * critMult;

  let effectiveDamage = 0;
  if (rawIncoming > 0) {
    if (input.ignoreArmor) {
      effectiveDamage = Math.max(1, round1(rawIncoming));
    } else {
      const afterDR = rawIncoming * (1 - target.damageReduction);
      const armorFactor = 100 / (100 + Math.max(0, target.armor));
      effectiveDamage = Math.max(1, round1(afterDR * armorFactor));
    }
  }

  const prevHp = target.hp;
  const shieldAbsorbed = round1(Math.min(target.shield, effectiveDamage));
  target.shield = round1(Math.max(0, target.shield - shieldAbsorbed));

  const hpDamage = round1(Math.max(0, effectiveDamage - shieldAbsorbed));
  target.hp = round1(Math.max(0, target.hp - hpDamage));
  const killed = prevHp > 0 && target.hp <= 0;
  if (target.hp <= 0) {
    target.defeated = true;
  }

  if (effectiveDamage > 0) {
    target.hitFlashSteps = PROVING_BAY_CONSTANTS.hitFlashSteps;
    target.lastHitTick = bay.tick;
    bay.idleSteps = 0;
    bay.totalHits += 1;
    bay.totalDamage = round1(bay.totalDamage + effectiveDamage);
    bay.damageSamples.push({
      tick: bay.tick,
      amount: effectiveDamage,
      crit,
      targetId: target.id,
    });
    if (crit) {
      bay.totalCritHits += 1;
      if (effectiveDamage > bay.peakCrit) {
        bay.peakCrit = effectiveDamage;
      }
    }
  }

  const stepEvents: ProvingBayEvent[] = [];
  const hitEv: ProvingBayEvent = {
    type: 'provingHit',
    tick: bay.tick,
    targetId: target.id,
    amount: effectiveDamage,
    shieldAbsorbed,
    hpDamage,
    crit,
    killed,
  };
  stepEvents.push(hitEv);
  pushEvent(bay, hitEv);

  if (simEvents) {
    simEvents.push({
      type: 'hit',
      target: target.entityId,
      x: target.x,
      z: target.z,
      amount: effectiveDamage,
      crit,
      player: false,
      killed,
    });
  }

  const proccedAilments: ProvingAilment[] = [];
  if (input.ailments) {
    for (const ailment of PROVING_AILMENTS) {
      const baseBuildup = input.ailments[ailment];
      if (!baseBuildup || baseBuildup <= 0) continue;
      const resistScale = 1 - target.ailmentResistance;
      const effectiveBuildup = round1(baseBuildup * resistScale);
      if (effectiveBuildup <= 0) continue;
      bay.idleSteps = 0;
      target.ailmentBuildup[ailment] = round1(target.ailmentBuildup[ailment] + effectiveBuildup);

      while (target.ailmentBuildup[ailment] >= PROVING_BAY_CONSTANTS.ailmentProcThreshold) {
        target.ailmentBuildup[ailment] = round1(
          target.ailmentBuildup[ailment] - PROVING_BAY_CONSTANTS.ailmentProcThreshold,
        );
        target.ailmentActiveSteps[ailment] = PROVING_BAY_CONSTANTS.ailmentProcDurationSteps;
        target.ailmentProcs[ailment] += 1;
        bay.ailmentProcs[ailment] += 1;
        bay.totalAilmentProcs += 1;
        proccedAilments.push(ailment);

        const procEv: ProvingBayEvent = {
          type: 'provingAilmentProc',
          tick: bay.tick,
          targetId: target.id,
          ailment,
          procCount: target.ailmentProcs[ailment],
        };
        stepEvents.push(procEv);
        pushEvent(bay, procEv);

        if (simEvents && ailment === 'shock') {
          simEvents.push({
            type: 'static',
            x: target.x,
            z: target.z,
            radius: 1.5,
          });
        }
      }
    }
  }

  const telemetry = getProvingTelemetry(bay);
  const telEv = emitTelemetryEvent(bay, telemetry);
  stepEvents.push(telEv);
  pushEvent(bay, telEv);

  return {
    targetId: target.id,
    effectiveDamage,
    shieldAbsorbed,
    hpDamage,
    crit,
    killed,
    proccedAilments,
    telemetry,
    events: stepEvents,
  };
}

/**
 * Applies incoming damage to the player while evaluating Proving Bay safety protections.
 * Inside the bay, fatal HP loss (`<= 0`) is intercepted: death and scrip loss are prevented,
 * HP is instantly restored to `maxHp`, and the player is safely reset to `bay.entrance`.
 */
export function applyPlayerDamageInBay(
  bay: ProvingBayState,
  player: ProvingPlayerState,
  incomingDamage: number,
  simEvents?: SimEvent[],
): ProvingPlayerDamageResult {
  const dmg = Math.max(0, round1(incomingDamage));
  const inBay = isInsideProvingBay(bay, player.x, player.z);

  if (inBay) {
    const projectedHp = round1(player.hp - dmg);
    if (projectedHp <= 0) {
      const safePlayer: ProvingPlayerState = {
        ...player,
        hp: player.maxHp,
        dead: false,
        x: bay.entrance.x,
        z: bay.entrance.z,
      };
      const safetyEv: ProvingBayEvent = {
        type: 'provingSafetyTrigger',
        tick: bay.tick,
        reason: 'fatal_hp_prevented',
      };
      pushEvent(bay, safetyEv);
      if (simEvents) {
        simEvents.push({
          type: 'hit',
          target: 0,
          x: player.x,
          z: player.z,
          amount: dmg,
          crit: false,
          player: true,
          killed: false,
        });
        simEvents.push({
          type: 'bark',
          speaker: 'PROVING-04',
          line: 'FATAL LOAD INTERCEPTED // INTEGRITY RESTORED AT BAY THRESHOLD.',
        });
      }
      return {
        player: safePlayer,
        damageTaken: dmg,
        deathPrevented: true,
        scripLost: 0,
        teleportedToEntrance: true,
        events: [safetyEv],
      };
    }

    if (simEvents && dmg > 0) {
      simEvents.push({
        type: 'hit',
        target: 0,
        x: player.x,
        z: player.z,
        amount: dmg,
        crit: false,
        player: true,
        killed: false,
      });
    }

    return {
      player: { ...player, hp: projectedHp, dead: false },
      damageTaken: dmg,
      deathPrevented: false,
      scripLost: 0,
      teleportedToEntrance: false,
      events: [],
    };
  }

  const nextHp = round1(Math.max(0, player.hp - dmg));
  const dead = nextHp <= 0;
  if (simEvents && dmg > 0) {
    simEvents.push({
      type: 'hit',
      target: 0,
      x: player.x,
      z: player.z,
      amount: dmg,
      crit: false,
      player: true,
      killed: dead,
    });
    if (dead) {
      simEvents.push({ type: 'playerDeath', x: player.x, z: player.z });
    }
  }

  return {
    player: { ...player, hp: nextHp, dead },
    damageTaken: dmg,
    deathPrevented: false,
    scripLost: 0,
    teleportedToEntrance: false,
    events: [],
  };
}

/**
 * Uses a stimpack with zero-consumption protection inside the Proving Bay.
 * Inside the bay, HP is healed without decrementing `player.stims`.
 */
export function tryUseStimInBay(
  bay: ProvingBayState,
  player: ProvingPlayerState,
  healShare = 0.45,
  simEvents?: SimEvent[],
): ProvingStimResult {
  const inBay = isInsideProvingBay(bay, player.x, player.z);
  if (player.dead || player.hp >= player.maxHp || player.stims <= 0) {
    return {
      player,
      used: false,
      consumed: false,
      healed: 0,
      events: [],
    };
  }

  const healAmount = round1(player.maxHp * Math.max(0, healShare));
  const nextHp = round1(Math.min(player.maxHp, player.hp + healAmount));
  const actualHeal = round1(nextHp - player.hp);

  const nextPlayer: ProvingPlayerState = {
    ...player,
    hp: nextHp,
    stims: inBay ? player.stims : player.stims - 1,
  };

  const events: ProvingBayEvent[] = [];
  if (inBay) {
    const safetyEv: ProvingBayEvent = {
      type: 'provingSafetyTrigger',
      tick: bay.tick,
      reason: 'stim_preserved',
    };
    events.push(safetyEv);
    pushEvent(bay, safetyEv);
  }

  if (simEvents) {
    simEvents.push({ type: 'stim' });
  }

  return {
    player: nextPlayer,
    used: true,
    consumed: !inBay,
    healed: actualHeal,
    events,
  };
}

/**
 * Advances the Proving Bay simulation by one fixed `1/60 s` step:
 *  - Decays hit-flash and active ailment proc timers.
 *  - Prunes the rolling 5-second (`300`-step) DPS interval.
 *  - Restores full HP, shield, and clears ailment stacks after `180` idle steps without hits.
 *  - Updates zero-penalty bay flags and rapid energy restoration when stepping out of the bay.
 */
export function stepProvingBay(
  bay: ProvingBayState,
  input?: ProvingStepInput,
  simEvents?: SimEvent[],
): ProvingStepResult {
  const events: ProvingBayEvent[] = bay.pendingEvents.splice(0, bay.pendingEvents.length);
  bay.tick += 1;

  for (const target of bay.targets) {
    if (target.hitFlashSteps > 0) {
      target.hitFlashSteps -= 1;
    }
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentActiveSteps[ailment] > 0) {
        target.ailmentActiveSteps[ailment] -= 1;
      }
    }
  }

  let hadHitThisStep = false;
  if (input?.hits && input.hits.length > 0) {
    hadHitThisStep = true;
    for (const entry of input.hits) {
      const hitRes = damageProvingTarget(bay, entry.targetId, entry.hit, simEvents);
      // Drain the pending events just added by damageProvingTarget into this step's list.
      bay.pendingEvents.splice(0, bay.pendingEvents.length);
      for (const ev of hitRes.events) {
        events.push(ev);
      }
    }
  }

  let resetTriggered = false;
  if (!hadHitThisStep && isAnyTargetDirty(bay)) {
    bay.idleSteps += 1;
    if (bay.idleSteps >= PROVING_BAY_CONSTANTS.idleResetSteps) {
      for (const target of bay.targets) {
        restoreTarget(target);
      }
      bay.idleSteps = 0;
      resetTriggered = true;
      const resetEv: ProvingBayEvent = {
        type: 'provingReset',
        tick: bay.tick,
        reason: 'idle_timeout',
        mode: bay.mode,
      };
      events.push(resetEv);
      if (simEvents) {
        simEvents.push({
          type: 'bark',
          speaker: 'PROVING-04',
          line: 'Bay targets auto-reset after 3s inactivity.',
        });
      }
    }
  } else if (!isAnyTargetDirty(bay)) {
    bay.idleSteps = 0;
  }

  let playerEnergy: number | null = null;
  if (input?.player) {
    const p = input.player;
    const inBay = isInsideProvingBay(bay, p.x, p.z);
    if (inBay) {
      bay.wasInsideBay = true;
      bay.rapidEnergyRestore = false;
      if (p.energy !== undefined) {
        playerEnergy = p.energy;
      }
    } else {
      const energyMax = p.energyMax ?? 100;
      if (bay.wasInsideBay && p.energy !== undefined && p.energy < energyMax) {
        bay.rapidEnergyRestore = true;
      }
      bay.wasInsideBay = false;
      if (p.energy !== undefined) {
        if (bay.rapidEnergyRestore) {
          const nextEnergy = round2(
            Math.min(energyMax, p.energy + PROVING_BAY_CONSTANTS.rapidEnergyRestorePerStep),
          );
          playerEnergy = nextEnergy;
          if (nextEnergy >= energyMax) {
            bay.rapidEnergyRestore = false;
            events.push({
              type: 'provingSafetyTrigger',
              tick: bay.tick,
              reason: 'energy_restored',
            });
          }
        } else {
          playerEnergy = p.energy;
        }
      }
    }
    bay.safety = buildSafetyFlags(inBay, bay.rapidEnergyRestore);
  }

  const telemetry = getProvingTelemetry(bay);
  if (hadHitThisStep || resetTriggered) {
    const alreadyHasTelemetry = events.some((e) => e.type === 'provingTelemetry');
    if (!alreadyHasTelemetry || resetTriggered) {
      events.push(emitTelemetryEvent(bay, telemetry));
    }
  }

  bay.events = events;

  return {
    tick: bay.tick,
    mode: bay.mode,
    resetTriggered,
    telemetry,
    safety: bay.safety,
    playerEnergy,
    events,
  };
}

/** Returns a deeply frozen, timestamp-free deterministic snapshot of the Proving Bay state. */
export function snapshotProvingBay(bay: ProvingBayState): ProvingBaySnapshot {
  const telemetry = getProvingTelemetry(bay);
  const targets: ProvingTargetSnapshot[] = bay.targets.map((t) =>
    Object.freeze({
      id: t.id,
      entityId: t.entityId,
      index: t.index,
      mode: t.mode,
      elite: t.elite,
      x: t.x,
      z: t.z,
      radius: t.radius,
      hp: t.hp,
      maxHp: t.maxHp,
      shield: t.shield,
      maxShield: t.maxShield,
      armor: t.armor,
      damageReduction: t.damageReduction,
      ailmentResistance: t.ailmentResistance,
      staggerResist: t.staggerResist,
      hitFlashSteps: t.hitFlashSteps,
      hitFlashIntensity: round2(t.hitFlashSteps / PROVING_BAY_CONSTANTS.hitFlashSteps),
      lastHitTick: t.lastHitTick,
      defeated: t.defeated,
      ailmentBuildup: Object.freeze({ ...t.ailmentBuildup }),
      ailmentActiveSteps: Object.freeze({ ...t.ailmentActiveSteps }),
      ailmentProcs: Object.freeze({ ...t.ailmentProcs }),
    }),
  );

  return Object.freeze({
    seed: bay.seed,
    tick: bay.tick,
    mode: bay.mode,
    idleSteps: bay.idleSteps,
    idleResetSteps: PROVING_BAY_CONSTANTS.idleResetSteps,
    center: bay.center,
    bounds: bay.bounds,
    entrance: bay.entrance,
    targets: Object.freeze(targets),
    telemetry,
    safety: bay.safety,
  });
}
