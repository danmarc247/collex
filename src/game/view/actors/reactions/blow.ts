/** What a hit of the simulation means for the body that takes it: from where, how hard, with what. Pure. */
import type { WeaponClass } from '../../../../sim/items';

/** A blade cuts, a blunt weapon or a blast throws, a bolt goes through, a current locks the joints. */
export type BlowKind = 'blade' | 'blunt' | 'bolt' | 'shock';

export interface Blow {
  /** Way it pushes, in the figure's own frame: to its left and ahead. Length 1, or 0 when it comes from nowhere. */
  left: number;
  ahead: number;
  /** 0.1 for a tick of poison, 0.3 for a light hit, 1 for the heaviest. */
  weight: number;
  kind: BlowKind;
}

/** From this weight on a hit counts as heavy: the spine bends and the figure has to step. */
export const HEAVY = 0.7;

const KIND: Readonly<Record<WeaponClass, BlowKind>> = {
  halberd: 'blade',
  baton: 'blunt',
  shotgun: 'blunt',
  rifle: 'bolt',
  proptool: 'blunt',
};

export interface HitSign {
  readonly amount: number;
  readonly crit: boolean;
  readonly dirX?: number;
  readonly dirZ?: number;
  readonly element?: string;
  readonly environment?: true;
}

export const blow = (): Blow => ({ left: 0, ahead: 0, weight: 0, kind: 'blunt' });

/** `yaw`: where the figure looks. `max`: its full health, 0 when unknown. */
export function readBlow(
  out: Blow,
  hit: HitSign,
  yaw: number,
  max: number,
  weapon: WeaponClass | undefined,
): Blow {
  const x = hit.dirX ?? 0;
  const z = hit.dirZ ?? 0;
  const length = Math.hypot(x, z);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.left = length ? (x * c - z * s) / length : 0;
  out.ahead = length ? (x * s + z * c) / length : 0;
  out.kind = hit.environment
    ? 'blunt'
    : hit.element === 'shock'
      ? 'shock'
      : ((weapon && KIND[weapon]) ?? 'blunt');
  if (!length) {
    out.weight = 0.1;
    return out;
  }
  const share = max > 0 ? hit.amount / max : 0;
  out.weight = Math.min(1, 0.3 + 1.6 * share);
  if (hit.crit) out.weight = Math.max(out.weight, 0.8);
  if (hit.environment) out.weight = 1;
  return out;
}
