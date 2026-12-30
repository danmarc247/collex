import type { WeaponClass } from '../../shared';
import { DEG } from '../math/angles';

export interface WeaponStats {
  /** Per combo index 0..2. */
  windup: readonly [number, number, number];
  active: readonly [number, number, number];
  recover: readonly [number, number, number];
  /** Full width of the hit arc in radians (2 PI = all around). */
  arc: readonly [number, number, number];
  range: readonly [number, number, number];
  mult: readonly [number, number, number];
  /** Flat weapon damage used when the sheet has none (no weapon equipped). */
  baseDamage: number;
  /** Knockback impulse in metres applied over a few steps. */
  knockback: number;
  /** Stagger built per hit before staggerPct. */
  stagger: number;
  /** Ranged classes: projectiles per shot, cone width, speed m/s, life in steps, damage share each. */
  projectile: null | {
    kind: 'pellet' | 'round';
    count: number;
    spread: number;
    speed: number;
    ttl: number;
    radius: number;
    pierce: number;
    share: number;
  };
  /** Batons: Static Charge gained per hit. */
  staticPerHit: number;
}

const BATON: WeaponStats = {
  windup: [5, 5, 6],
  active: [3, 3, 3],
  recover: [6, 6, 9],
  arc: [100 * DEG, 100 * DEG, 120 * DEG],
  range: [1.9, 1.9, 2.0],
  mult: [1, 1, 1.3],
  baseDamage: 7,
  knockback: 0.35,
  stagger: 18,
  projectile: null,
  staticPerHit: 12,
};

export const WEAPONS: Record<WeaponClass, WeaponStats> = {
  halberd: {
    windup: [12, 12, 14],
    active: [4, 4, 6],
    recover: [14, 14, 18],
    arc: [150 * DEG, 150 * DEG, Math.PI * 2],
    range: [3.0, 3.0, 3.2],
    mult: [1, 1.1, 1.5],
    baseDamage: 14,
    knockback: 1.1,
    stagger: 24,
    projectile: null,
    staticPerHit: 0,
  },
  baton: BATON,
  shotgun: {
    windup: [4, 4, 4],
    active: [1, 1, 1],
    recover: [26, 26, 26],
    arc: [34 * DEG, 34 * DEG, 34 * DEG],
    range: [8, 8, 8],
    mult: [1, 1, 1],
    baseDamage: 10,
    knockback: 2.6,
    stagger: 10,
    projectile: {
      kind: 'pellet',
      count: 9,
      spread: 34 * DEG,
      speed: 30,
      ttl: 16,
      radius: 0.15,
      pierce: 0,
      share: 0.35,
    },
    staticPerHit: 0,
  },
  rifle: {
    windup: [8, 8, 8],
    active: [1, 1, 1],
    recover: [18, 18, 18],
    arc: [0, 0, 0],
    range: [30, 30, 30],
    mult: [1, 1, 1],
    baseDamage: 16,
    knockback: 0.6,
    stagger: 30,
    projectile: {
      kind: 'round',
      count: 1,
      spread: 0,
      speed: 60,
      ttl: 30,
      radius: 0.2,
      pierce: 1,
      share: 1,
    },
    staticPerHit: 0,
  },
  /** Swings like a baton; its third hit also throws the light cone below. */
  proptool: BATON,
};

/** Light cone of the third Prop-Tool hit. It staggers and deals no damage. Spec: floodlight-strobe. */
export const STROBE = {
  range: 5,
  arc: 50 * DEG,
  /** Steps before the same enemy can be staggered by the light again. */
  againSteps: 180,
  /** Stagger build-up of elites and bosses, which never stagger at once. */
  push: 30,
} as const;

/** Unarmed: a weak baton. */
export const UNARMED_DAMAGE_SHARE = 0.5;

export const STATIC_DEBT = { max: 100, radius: 3.5, damageMult: 3, stagger: 100 } as const;

/** Triple Strike Lens lens: extra delayed hits per strike. */
export const SHEARING = { hits: 3, share: 0.4, gap: 9 } as const;
