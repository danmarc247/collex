/**
 * Pure simulation Within-Zone Tension Director.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 * Computes a deterministic normalized tension scalar (0.00..1.00), discrete TensionBand,
 * and subtle visual/audio escalation hints from floor depth, clearance, stragglers, and boss state.
 */

import { resolveSector1BossPhase } from '../ai/bossChoreography';
import type { Sim } from '../sim';
import { Enemy, Health, Run } from '../traits';
import { getSector1FloorDescent } from './flow';

export type TensionBand =
  'recon' | 'escalating' | 'compressed' | 'boss_telegraph' | 'boss_climax' | 'extraction_relief';

export type ZoneBossState = 'dormant' | 'telegraphing' | 'boss_active' | 'defeated';

export type BossPhase = 1 | 2 | 3;

export const STRAGGLER_COMPRESSION_THRESHOLD = 5;
export const EXTRACTION_RELIEF_TENSION = 0.2;
export const BOSS_TELEGRAPH_TENSION = 0.95;

export interface ZoneTensionInput {
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly clearanceRatio: number;
  readonly remainingHostiles: number;
  readonly awakeEnemies?: number;
  readonly bossState: ZoneBossState;
  readonly bossPhase?: BossPhase;
}

export interface MutableZoneTensionInput {
  floorIndex: number;
  totalFloors: number;
  clearanceRatio: number;
  remainingHostiles: number;
  awakeEnemies: number;
  bossState: ZoneBossState;
  bossPhase: BossPhase;
}

export interface ZoneTensionVisualHints {
  readonly fogDensityMult: number;
  readonly flickerRateMult: number;
  readonly steamAgitation: number;
  readonly climaxPowerDip: boolean;
  readonly vignetteIntensity: number;
}

export interface MutableZoneTensionVisualHints {
  fogDensityMult: number;
  flickerRateMult: number;
  steamAgitation: number;
  climaxPowerDip: boolean;
  vignetteIntensity: number;
}

export interface ZoneTensionAudioHints {
  readonly ambienceGainMult: number;
  readonly subBassRumble: number;
  readonly ventPressure: number;
  readonly alarmActive: boolean;
}

export interface MutableZoneTensionAudioHints {
  ambienceGainMult: number;
  subBassRumble: number;
  ventPressure: number;
  alarmActive: boolean;
}

export interface ZoneTensionState {
  readonly tension: number;
  readonly band: TensionBand;
  readonly visualHints: ZoneTensionVisualHints;
  readonly audioHints: ZoneTensionAudioHints;
}

export interface MutableZoneTensionState {
  tension: number;
  band: TensionBand;
  visualHints: MutableZoneTensionVisualHints;
  audioHints: MutableZoneTensionAudioHints;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function normalizeBossPhase(phase: BossPhase | undefined): BossPhase {
  if (phase === 2 || phase === 3) return phase;
  return 1;
}

function writeFloorBandAndRange(
  floorIndex: number,
  totalFloors: number,
  out: { band: TensionBand; min: number; max: number },
): void {
  if (floorIndex <= 1) {
    out.band = 'recon';
    out.min = 0.15;
    out.max = 0.3;
    return;
  }
  if (totalFloors >= 2 && floorIndex >= totalFloors) {
    out.band = 'compressed';
    out.min = 0.72;
    out.max = 0.88;
    return;
  }
  if (floorIndex === 2) {
    out.band = 'escalating';
    out.min = 0.3;
    out.max = 0.48;
    return;
  }
  const midCount = Math.max(1, totalFloors - 3);
  const midIndex = clamp(floorIndex - 3, 0, midCount - 1);
  out.band = 'compressed';
  out.min = 0.48 + (midIndex / midCount) * 0.24;
  out.max = 0.48 + ((midIndex + 1) / midCount) * 0.24;
}

const floorRangeScratch = { band: 'recon' as TensionBand, min: 0.15, max: 0.3 };

function writeVisualHints(
  band: TensionBand,
  tension: number,
  floorIndex: number,
  out: MutableZoneTensionVisualHints,
): void {
  if (band === 'extraction_relief') {
    out.fogDensityMult = 1.02;
    out.flickerRateMult = 1.08;
    out.steamAgitation = 0.2;
    out.climaxPowerDip = false;
    out.vignetteIntensity = 0.02;
    return;
  }

  const floorFogStep = Math.max(0, floorIndex - 1) * 0.055;
  out.fogDensityMult = round3(1 + floorFogStep + tension * 0.04);
  out.flickerRateMult = round3(1 + tension * 0.65);
  out.steamAgitation = round3(clamp01(0.1 + tension * 0.85));
  out.climaxPowerDip = band === 'boss_telegraph';

  let vignetteIntensity = 0;
  if (band === 'escalating') {
    vignetteIntensity = round3(0.03 + tension * 0.08);
  } else if (band === 'compressed') {
    vignetteIntensity = round3(0.06 + tension * 0.12);
  } else if (band === 'boss_telegraph') {
    vignetteIntensity = 0.22;
  } else if (band === 'boss_climax') {
    vignetteIntensity = round3(0.24 + (tension - 0.96) * 1.5);
  }
  out.vignetteIntensity = vignetteIntensity;
}

function writeAudioHints(band: TensionBand, tension: number, out: MutableZoneTensionAudioHints): void {
  if (band === 'extraction_relief') {
    out.ambienceGainMult = 1.05;
    out.subBassRumble = 0.12;
    out.ventPressure = 0.18;
    out.alarmActive = false;
    return;
  }

  out.ambienceGainMult = round3(1 + tension * 0.35);
  out.subBassRumble = round3(clamp01(tension * 0.9 + (band === 'boss_climax' ? 0.1 : 0)));
  out.ventPressure = round3(clamp01(0.1 + tension * 0.85));
  out.alarmActive = band === 'boss_telegraph';
}

/** Allocates a reusable ZoneTensionInput buffer for zero-alloc per-frame sampling. */
export function createZoneTensionInput(): MutableZoneTensionInput {
  return {
    floorIndex: 1,
    totalFloors: 1,
    clearanceRatio: 0,
    remainingHostiles: 0,
    awakeEnemies: 0,
    bossState: 'dormant',
    bossPhase: 1,
  };
}

/** Allocates a reusable ZoneTensionState buffer for zero-alloc per-frame computation. */
export function createZoneTensionState(): MutableZoneTensionState {
  return {
    tension: 0,
    band: 'recon',
    visualHints: {
      fogDensityMult: 1,
      flickerRateMult: 1,
      steamAgitation: 0.1,
      climaxPowerDip: false,
      vignetteIntensity: 0,
    },
    audioHints: {
      ambienceGainMult: 1,
      subBassRumble: 0,
      ventPressure: 0.1,
      alarmActive: false,
    },
  };
}

/**
 * Computes deterministic within-zone tension into a pre-allocated output state (zero heap allocations).
 */
export function computeZoneTensionInto(
  input: ZoneTensionInput,
  out: MutableZoneTensionState,
): ZoneTensionState {
  const totalFloors = Math.max(1, Math.floor(Number.isFinite(input.totalFloors) ? input.totalFloors : 1));
  const floorIndex = clamp(
    Math.floor(Number.isFinite(input.floorIndex) ? input.floorIndex : 1),
    1,
    totalFloors,
  );
  const clearance = clamp01(input.clearanceRatio);
  const remainingHostiles = Math.max(
    0,
    Math.floor(Number.isFinite(input.remainingHostiles) ? input.remainingHostiles : 0),
  );
  const awakeEnemies = Math.max(
    0,
    Math.floor(Number.isFinite(input.awakeEnemies ?? 0) ? (input.awakeEnemies ?? 0) : 0),
  );
  const bossPhase = normalizeBossPhase(input.bossPhase);

  let band: TensionBand;
  let tension: number;

  if (input.bossState === 'defeated') {
    band = 'extraction_relief';
    tension = EXTRACTION_RELIEF_TENSION;
  } else if (input.bossState === 'telegraphing') {
    band = 'boss_telegraph';
    tension = BOSS_TELEGRAPH_TENSION;
  } else if (input.bossState === 'boss_active') {
    band = 'boss_climax';
    tension = bossPhase === 1 ? 0.96 : bossPhase === 2 ? 0.98 : 1;
  } else {
    writeFloorBandAndRange(floorIndex, totalFloors, floorRangeScratch);
    band = floorRangeScratch.band;

    const combatPressure = Math.min(1, awakeEnemies / 6);
    const isStragglerState = remainingHostiles <= STRAGGLER_COMPRESSION_THRESHOLD;
    const stragglerNorm = isStragglerState
      ? remainingHostiles === 0
        ? 1
        : (STRAGGLER_COMPRESSION_THRESHOLD + 1 - remainingHostiles) / STRAGGLER_COMPRESSION_THRESHOLD
      : 0;

    let progress = clearance * 0.55 + combatPressure * 0.25 + stragglerNorm * 0.2;
    if (totalFloors >= 2 && floorIndex === totalFloors && isStragglerState) {
      progress = Math.max(progress, 0.55 + stragglerNorm * 0.45);
    }
    progress = clamp01(progress);

    tension = round3(floorRangeScratch.min + progress * (floorRangeScratch.max - floorRangeScratch.min));
  }

  out.tension = tension;
  out.band = band;
  writeVisualHints(band, tension, floorIndex, out.visualHints);
  writeAudioHints(band, tension, out.audioHints);
  return out;
}

/**
 * Computes deterministic within-zone tension, band, and subtle visual/audio escalation hints.
 */
export function computeZoneTension(input: ZoneTensionInput): ZoneTensionState {
  return computeZoneTensionInto(input, createZoneTensionState());
}

function resetNeutralTensionState(out: MutableZoneTensionState): void {
  out.tension = 0;
  out.band = 'recon';
  out.visualHints.fogDensityMult = 1;
  out.visualHints.flickerRateMult = 1;
  out.visualHints.steamAgitation = 0.1;
  out.visualHints.climaxPowerDip = false;
  out.visualHints.vignetteIntensity = 0;
  out.audioHints.ambienceGainMult = 1;
  out.audioHints.subBassRumble = 0;
  out.audioHints.ventPressure = 0.1;
  out.audioHints.alarmActive = false;
}

/**
 * Reads live floor, hostile clearance, boss summon telegraph, and boss phase state from `sim`
 * without mutating `sim` and without allocating per frame. Returns `true` when in a combat zone.
 */
export function sampleLiveZoneTension(
  sim: Sim,
  inputOut: MutableZoneTensionInput,
  stateOut: MutableZoneTensionState,
): boolean {
  const r = sim.world.get(Run);
  const scene = r?.scene ?? 'hub';
  if (scene === 'hub' || scene === 'reference') {
    inputOut.floorIndex = 1;
    inputOut.totalFloors = 1;
    inputOut.clearanceRatio = 0;
    inputOut.remainingHostiles = 0;
    inputOut.awakeEnemies = 0;
    inputOut.bossState = 'dormant';
    inputOut.bossPhase = 1;
    resetNeutralTensionState(stateOut);
    return false;
  }

  const descent = getSector1FloorDescent(sim);
  let aliveEnemies = 0;
  let awakeEnemies = 0;
  let hasBoss = false;
  let bossHp = 0;
  let bossMaxHp = 1;

  const enemies = sim.world.query(Enemy, Health);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e) continue;
    const E = e.get(Enemy);
    const h = e.get(Health);
    if (!E || !h || h.hp <= 0 || E.state === 'dead') continue;
    aliveEnemies++;
    if (E.awake) awakeEnemies++;
    const isBoss = E.kind === 'understudy' || E.pack === 9999 || Boolean((E as { boss?: boolean }).boss);
    if (isBoss && (descent?.floorStatus === 'boss_active' || E.awake || h.hp < h.max)) {
      hasBoss = true;
      bossHp = Math.max(0, h.hp);
      bossMaxHp = Math.max(1, h.max);
    }
  }

  if (descent !== null) {
    const initialHostiles = Math.max(
      descent.activeClearance.initialHostiles,
      descent.activeClearance.remainingHostiles,
    );
    const remainingHostiles = descent.activeClearance.remainingHostiles;
    inputOut.floorIndex = descent.currentFloor;
    inputOut.totalFloors = descent.totalFloors;
    inputOut.remainingHostiles = remainingHostiles;
    inputOut.clearanceRatio =
      initialHostiles > 0 ? clamp01((initialHostiles - remainingHostiles) / initialHostiles) : 1;
    inputOut.awakeEnemies = awakeEnemies;
    inputOut.bossState = descent.activeClearance.bossState;
    inputOut.bossPhase = hasBoss ? resolveSector1BossPhase(bossHp, bossMaxHp) : 1;
  } else {
    const depth = Math.max(1, r?.depth ?? 1);
    const defaultTotalFloors = scene === 'tenement' ? 3 : scene === 'foundry' ? 4 : 5;
    const totalFloors = Math.max(defaultTotalFloors, depth);
    const floorIndex = Math.min(totalFloors, depth);
    const initialHostiles = Math.max(aliveEnemies, sim.level.spawns.length);
    inputOut.floorIndex = floorIndex;
    inputOut.totalFloors = totalFloors;
    inputOut.remainingHostiles = aliveEnemies;
    inputOut.clearanceRatio =
      initialHostiles > 0 ? clamp01((initialHostiles - aliveEnemies) / initialHostiles) : 1;
    inputOut.awakeEnemies = awakeEnemies;
    inputOut.bossState = hasBoss
      ? 'boss_active'
      : aliveEnemies === 0 && r?.exitOpen && r?.flow !== 'dead'
        ? 'defeated'
        : 'dormant';
    inputOut.bossPhase = hasBoss ? resolveSector1BossPhase(bossHp, bossMaxHp) : 1;
  }

  computeZoneTensionInto(inputOut, stateOut);
  return true;
}
