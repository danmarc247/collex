/** How heavy a body is on its feet, by its kind and its width. */
import type { EnemyKind } from '../../level';
import { ENEMY_STATS } from '../../tuning';
import { ENEMY_INERTIA_PROFILES, type EnemyInertiaProfile } from '../enemyLocomotion';

const UNDERSTUDY_INERTIA_PROFILE: EnemyInertiaProfile = {
  id: 'enforcer',
  mass: 1.4,
  friction: 0.95,
  maxSpeed: ENEMY_STATS.understudy.speed,
  radius: ENEMY_STATS.understudy.radius,
  accelRate: 6.5,
  decelRate: 11.0,
  turnRateRadPerSec: 10.0,
  turnSpeedRetention: 0.85,
  microTurnMaxRad: (24 * Math.PI) / 180,
  pivotBrakeMult: 1.8,
  flying: false,
};

/** More widths than the species of a kind have. */
export const MAX_SIZED_PROFILES = 32;

/** Profiles of bodies that are not as wide as their kind. A full list starts again: it only saves copies. */
export function createInertiaProfiles() {
  const sized = new Map<EnemyKind, Map<number, EnemyInertiaProfile>>();
  function profileFor(kind: EnemyKind, radius: number): EnemyInertiaProfile {
    const base = kind === 'understudy' ? UNDERSTUDY_INERTIA_PROFILE : ENEMY_INERTIA_PROFILES[kind];
    if (Math.abs(radius - base.radius) <= 1e-6) return base;
    let widths = sized.get(kind);
    if (!widths) {
      widths = new Map();
      sized.set(kind, widths);
    }
    let profile = widths.get(radius);
    if (!profile) {
      if (widths.size >= MAX_SIZED_PROFILES) widths.clear();
      profile = { ...base, radius };
      widths.set(radius, profile);
    }
    return profile;
  }
  return { profileFor, kept: (kind: EnemyKind): number => sized.get(kind)?.size ?? 0 };
}

export const inertiaProfileFor = createInertiaProfiles().profileFor;
