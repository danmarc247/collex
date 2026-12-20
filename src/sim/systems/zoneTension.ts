/**
 * Pure simulation Within-Zone Tension Director.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 * Computes a deterministic normalized tension scalar (0.00..1.00), discrete TensionBand,
 * and subtle visual/audio escalation hints from floor depth, clearance, stragglers, and boss state.
 */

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

export interface ZoneTensionVisualHints {
  readonly fogDensityMult: number;
  readonly flickerRateMult: number;
  readonly steamAgitation: number;
  readonly climaxPowerDip: boolean;
  readonly vignetteIntensity: number;
}

export interface ZoneTensionAudioHints {
  readonly ambienceGainMult: number;
  readonly subBassRumble: number;
  readonly ventPressure: number;
  readonly alarmActive: boolean;
}

export interface ZoneTensionState {
  readonly tension: number;
  readonly band: TensionBand;
  readonly visualHints: ZoneTensionVisualHints;
  readonly audioHints: ZoneTensionAudioHints;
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

function getFloorBandAndRange(
  floorIndex: number,
  totalFloors: number,
): { readonly band: TensionBand; readonly min: number; readonly max: number } {
  if (floorIndex <= 1) {
    return { band: 'recon', min: 0.15, max: 0.3 };
  }
  if (totalFloors >= 2 && floorIndex >= totalFloors) {
    return { band: 'compressed', min: 0.72, max: 0.88 };
  }
  if (floorIndex === 2) {
    return { band: 'escalating', min: 0.3, max: 0.48 };
  }
  const midCount = Math.max(1, totalFloors - 3);
  const midIndex = clamp(floorIndex - 3, 0, midCount - 1);
  const min = 0.48 + (midIndex / midCount) * 0.24;
  const max = 0.48 + ((midIndex + 1) / midCount) * 0.24;
  return { band: 'compressed', min, max };
}

function buildVisualHints(band: TensionBand, tension: number, floorIndex: number): ZoneTensionVisualHints {
  if (band === 'extraction_relief') {
    return {
      fogDensityMult: 1.02,
      flickerRateMult: 1.08,
      steamAgitation: 0.2,
      climaxPowerDip: false,
      vignetteIntensity: 0.02,
    };
  }

  const floorFogStep = Math.max(0, floorIndex - 1) * 0.055;
  const fogDensityMult = round3(1 + floorFogStep + tension * 0.04);
  const flickerRateMult = round3(1 + tension * 0.65);
  const steamAgitation = round3(clamp01(0.1 + tension * 0.85));
  const climaxPowerDip = band === 'boss_telegraph';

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

  return {
    fogDensityMult,
    flickerRateMult,
    steamAgitation,
    climaxPowerDip,
    vignetteIntensity,
  };
}

function buildAudioHints(band: TensionBand, tension: number): ZoneTensionAudioHints {
  if (band === 'extraction_relief') {
    return {
      ambienceGainMult: 1.05,
      subBassRumble: 0.12,
      ventPressure: 0.18,
      alarmActive: false,
    };
  }

  const ambienceGainMult = round3(1 + tension * 0.35);
  const subBassRumble = round3(clamp01(tension * 0.9 + (band === 'boss_climax' ? 0.1 : 0)));
  const ventPressure = round3(clamp01(0.1 + tension * 0.85));
  const alarmActive = band === 'boss_telegraph';

  return {
    ambienceGainMult,
    subBassRumble,
    ventPressure,
    alarmActive,
  };
}

/**
 * Computes deterministic within-zone tension, band, and subtle visual/audio escalation hints.
 */
export function computeZoneTension(input: ZoneTensionInput): ZoneTensionState {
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
    const floorRange = getFloorBandAndRange(floorIndex, totalFloors);
    band = floorRange.band;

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

    tension = round3(floorRange.min + progress * (floorRange.max - floorRange.min));
  }

  return {
    tension,
    band,
    visualHints: buildVisualHints(band, tension, floorIndex),
    audioHints: buildAudioHints(band, tension),
  };
}
