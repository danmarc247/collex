import {
  BOSS_BEAT_1_END,
  BOSS_BEAT_2_END,
  BOSS_BEAT_3_END,
  BOSS_LOOT_EJECT_BEAT_SPAN,
  BOSS_SPECS,
  type BossDeathArchetype,
  type DeathChoreographyFrame,
  MAX_DEATH_EMISSIVE_STRENGTH,
  RARE_BEAT_1_END,
  RARE_BEAT_2_END,
  RARE_BEAT_3_END,
  RARE_LOOT_EJECT_BEAT_SPAN,
  RARE_SPECS,
  type RareDeathVariant,
} from './deathTimings';

export {
  BOSS_DEATH_ARCHETYPES,
  type BossDeathArchetype,
  type DeathChoreographyFrame,
  type DeathChoreographyPhase,
  MAX_DEATH_EMISSIVE_STRENGTH,
  RARE_DEATH_VARIANTS,
  type RareDeathVariant,
} from './deathTimings';

function clamp01(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.min(v, 1);
}

function clampEmissive(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.min(v, MAX_DEATH_EMISSIVE_STRENGTH);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInQuad(t: number): number {
  return t * t;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
}

/** Allocates a reusable `DeathChoreographyFrame` scratch object for zero-allocation evaluation. */
export function createDeathChoreographyFrame(): DeathChoreographyFrame {
  return {
    phase: 'lock',
    progress: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    tiltRad: 0,
    jitterX: 0,
    jitterZ: 0,
    emissiveHex: 0xffffff,
    emissiveStrength: 0,
    ditherReveal: 1,
    shockwaveRadius: 0,
    lootEjectNow: false,
    stainRadius: 0,
    foleyCue: null,
  };
}

/** Returns the deterministic total duration (in seconds) of a Boss death choreography. */
export function getBossDeathDurationS(archetype: BossDeathArchetype): number {
  return BOSS_SPECS[archetype].durationS;
}

/** Returns the deterministic total duration (in seconds) of a Rare enemy death choreography. */
export function getRareDeathDurationS(variant: RareDeathVariant): number {
  return RARE_SPECS[variant].durationS;
}

/**
 * Evaluates a 4-beat Boss death choreography (`2.10–2.40 s`) deterministically into `out`
 * with zero heap allocations when `out` is supplied.
 */
export function evaluateBossDeathChoreography(
  archetype: BossDeathArchetype,
  elapsedS: number,
  reducedMotion = false,
  out: DeathChoreographyFrame = createDeathChoreographyFrame(),
): DeathChoreographyFrame {
  const spec = BOSS_SPECS[archetype];
  const safeElapsed = Number.isFinite(elapsedS) && elapsedS > 0 ? elapsedS : 0;
  const u = clamp01(safeElapsed / spec.durationS);

  out.progress = u;
  out.emissiveHex = spec.emissiveHex;
  out.lootEjectNow = false;

  if (u >= 1) {
    out.phase = 'done';
    out.scaleX = spec.collapseScaleX;
    out.scaleY = spec.collapseScaleY * 0.85;
    out.scaleZ = spec.collapseScaleZ;
    out.tiltRad = spec.tiltMaxRad;
    out.jitterX = 0;
    out.jitterZ = 0;
    out.emissiveStrength = 0;
    out.ditherReveal = 0;
    out.shockwaveRadius = 0;
    out.stainRadius = spec.stainMax;
    out.foleyCue = null;
    return out;
  }

  const overloadEndScaleXZ = 1 + spec.overloadSwell;
  const overloadEndScaleY = 1 + spec.overloadSwell * 0.45;

  if (u < BOSS_BEAT_1_END) {
    const b = u / BOSS_BEAT_1_END;
    const e = easeOutCubic(b);
    out.phase = 'lock';
    out.scaleX = lerp(1, 1.04, e);
    out.scaleY = lerp(1, 0.93, e);
    out.scaleZ = lerp(1, 1.04, e);
    out.tiltRad = lerp(0, spec.tiltMaxRad * 0.08, e);
    if (reducedMotion || safeElapsed === 0) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * 0.35 * e;
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.baseEmissive, spec.peakEmissive * 0.48, e));
    out.ditherReveal = 1;
    out.shockwaveRadius = 0;
    out.stainRadius = lerp(0, spec.stainMax * 0.14, e);
    out.foleyCue = `${spec.foleyPrefix}_lock`;
    return out;
  }

  if (u < BOSS_BEAT_2_END) {
    const b = (u - BOSS_BEAT_1_END) / (BOSS_BEAT_2_END - BOSS_BEAT_1_END);
    const e = easeInOutQuad(b);
    const pulse = reducedMotion ? 0 : 0.04 * Math.sin(b * Math.PI * 5);
    out.phase = 'overload';
    out.scaleX = lerp(1.04, overloadEndScaleXZ, e) + pulse;
    out.scaleY = lerp(0.93, overloadEndScaleY, e) - pulse * 0.5;
    out.scaleZ = lerp(1.04, overloadEndScaleXZ, e) + pulse;
    out.tiltRad = lerp(spec.tiltMaxRad * 0.08, spec.tiltMaxRad * 0.28, e);
    if (reducedMotion) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * (0.4 + 0.6 * b);
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive * 0.48, spec.peakEmissive, e));
    out.ditherReveal = 1;
    out.shockwaveRadius = spec.shockwaveMax * 0.18 * easeInQuad(b);
    out.stainRadius = lerp(spec.stainMax * 0.14, spec.stainMax * 0.44, e);
    out.foleyCue = `${spec.foleyPrefix}_overload`;
    return out;
  }

  if (u < BOSS_BEAT_3_END) {
    const b = (u - BOSS_BEAT_2_END) / (BOSS_BEAT_3_END - BOSS_BEAT_2_END);
    const e = easeOutCubic(b);
    out.phase = 'collapse';
    out.scaleX = lerp(overloadEndScaleXZ, spec.collapseScaleX, e);
    out.scaleY = lerp(overloadEndScaleY, spec.collapseScaleY, e);
    out.scaleZ = lerp(overloadEndScaleXZ, spec.collapseScaleZ, e);
    out.tiltRad = lerp(spec.tiltMaxRad * 0.28, spec.tiltMaxRad, e);
    if (reducedMotion) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * (1 - b) * 0.65;
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive, spec.peakEmissive * 0.56, b));
    out.ditherReveal = 1;
    out.shockwaveRadius = lerp(spec.shockwaveMax * 0.18, spec.shockwaveMax, easeOutCubic(b));
    out.lootEjectNow = b < BOSS_LOOT_EJECT_BEAT_SPAN;
    out.stainRadius = lerp(spec.stainMax * 0.44, spec.stainMax * 0.92, e);
    out.foleyCue = `${spec.foleyPrefix}_collapse`;
    return out;
  }

  // Beat 4: dissolve (ditherReveal: 1 -> 0)
  const b = (u - BOSS_BEAT_3_END) / (1 - BOSS_BEAT_3_END);
  const e = easeInOutQuad(b);
  out.phase = 'dissolve';
  out.scaleX = spec.collapseScaleX;
  out.scaleY = lerp(spec.collapseScaleY, spec.collapseScaleY * 0.85, e);
  out.scaleZ = spec.collapseScaleZ;
  out.tiltRad = spec.tiltMaxRad;
  out.jitterX = 0;
  out.jitterZ = 0;
  out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive * 0.56, 0, e));
  out.ditherReveal = clamp01(1 - b);
  out.shockwaveRadius = lerp(spec.shockwaveMax, 0, e);
  out.stainRadius = lerp(spec.stainMax * 0.92, spec.stainMax, e);
  out.foleyCue = `${spec.foleyPrefix}_dissolve`;
  return out;
}

/**
 * Evaluates a snappy 4-beat Rare enemy death choreography (`0.50–0.70 s`) deterministically
 * into `out` with zero heap allocations when `out` is supplied.
 */
export function evaluateRareDeathChoreography(
  variant: RareDeathVariant,
  elapsedS: number,
  reducedMotion = false,
  out: DeathChoreographyFrame = createDeathChoreographyFrame(),
): DeathChoreographyFrame {
  const spec = RARE_SPECS[variant];
  const safeElapsed = Number.isFinite(elapsedS) && elapsedS > 0 ? elapsedS : 0;
  const u = clamp01(safeElapsed / spec.durationS);

  out.progress = u;
  out.emissiveHex = spec.emissiveHex;
  out.lootEjectNow = false;

  if (u >= 1) {
    out.phase = 'done';
    out.scaleX = spec.collapseScaleX;
    out.scaleY = spec.collapseScaleY * 0.85;
    out.scaleZ = spec.collapseScaleZ;
    out.tiltRad = spec.tiltMaxRad;
    out.jitterX = 0;
    out.jitterZ = 0;
    out.emissiveStrength = 0;
    out.ditherReveal = 0;
    out.shockwaveRadius = 0;
    out.stainRadius = spec.stainMax;
    out.foleyCue = null;
    return out;
  }

  if (u < RARE_BEAT_1_END) {
    const b = u / RARE_BEAT_1_END;
    const e = easeOutCubic(b);
    out.phase = 'lock';
    out.scaleX = lerp(1, 1.05, e);
    out.scaleY = lerp(1, 0.92, e);
    out.scaleZ = lerp(1, 1.05, e);
    out.tiltRad = lerp(0, spec.tiltMaxRad * 0.1, e);
    if (reducedMotion || safeElapsed === 0) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * 0.4 * e;
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.baseEmissive, spec.peakEmissive * 0.52, e));
    out.ditherReveal = 1;
    out.shockwaveRadius = 0;
    out.stainRadius = lerp(0, spec.stainMax * 0.15, e);
    out.foleyCue = `${spec.foleyPrefix}_lock`;
    return out;
  }

  if (u < RARE_BEAT_2_END) {
    const b = (u - RARE_BEAT_1_END) / (RARE_BEAT_2_END - RARE_BEAT_1_END);
    const e = easeInOutQuad(b);
    out.phase = 'overload';
    out.scaleX = lerp(1.05, spec.overloadScaleX, e);
    out.scaleY = lerp(0.92, spec.overloadScaleY, e);
    out.scaleZ = lerp(1.05, spec.overloadScaleZ, e);
    out.tiltRad = lerp(spec.tiltMaxRad * 0.1, spec.tiltMaxRad * 0.35, e);
    if (reducedMotion) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * (0.45 + 0.55 * b);
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive * 0.52, spec.peakEmissive, e));
    out.ditherReveal = 1;
    out.shockwaveRadius = spec.shockwaveMax * 0.22 * easeInQuad(b);
    out.stainRadius = lerp(spec.stainMax * 0.15, spec.stainMax * 0.48, e);
    out.foleyCue = `${spec.foleyPrefix}_overload`;
    return out;
  }

  if (u < RARE_BEAT_3_END) {
    const b = (u - RARE_BEAT_2_END) / (RARE_BEAT_3_END - RARE_BEAT_2_END);
    const e = easeOutCubic(b);
    out.phase = 'collapse';
    out.scaleX = lerp(spec.overloadScaleX, spec.collapseScaleX, e);
    out.scaleY = lerp(spec.overloadScaleY, spec.collapseScaleY, e);
    out.scaleZ = lerp(spec.overloadScaleZ, spec.collapseScaleZ, e);
    out.tiltRad = lerp(spec.tiltMaxRad * 0.35, spec.tiltMaxRad, e);
    if (reducedMotion) {
      out.jitterX = 0;
      out.jitterZ = 0;
    } else {
      const jAmp = spec.jitterAmp * (1 - b) * 0.5;
      out.jitterX = jAmp * Math.sin(safeElapsed * spec.jitterFreqX);
      out.jitterZ = jAmp * Math.cos(safeElapsed * spec.jitterFreqZ);
    }
    out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive, spec.peakEmissive * 0.5, b));
    out.ditherReveal = 1;
    out.shockwaveRadius = lerp(spec.shockwaveMax * 0.22, spec.shockwaveMax, e);
    out.lootEjectNow = b < RARE_LOOT_EJECT_BEAT_SPAN;
    out.stainRadius = lerp(spec.stainMax * 0.48, spec.stainMax * 0.9, e);
    out.foleyCue = `${spec.foleyPrefix}_collapse`;
    return out;
  }

  const b = (u - RARE_BEAT_3_END) / (1 - RARE_BEAT_3_END);
  const e = easeInOutQuad(b);
  out.phase = 'dissolve';
  out.scaleX = spec.collapseScaleX;
  out.scaleY = lerp(spec.collapseScaleY, spec.collapseScaleY * 0.85, e);
  out.scaleZ = spec.collapseScaleZ;
  out.tiltRad = spec.tiltMaxRad;
  out.jitterX = 0;
  out.jitterZ = 0;
  out.emissiveStrength = clampEmissive(lerp(spec.peakEmissive * 0.5, 0, e));
  out.ditherReveal = clamp01(1 - b);
  out.shockwaveRadius = lerp(spec.shockwaveMax, 0, e);
  out.stainRadius = lerp(spec.stainMax * 0.9, spec.stainMax, e);
  out.foleyCue = `${spec.foleyPrefix}_dissolve`;
  return out;
}
