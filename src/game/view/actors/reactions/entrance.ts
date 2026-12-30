/**
 * How an enemy comes up when the simulation wakes or spawns it. Only looks: it can be hit and may act from the
 * first step on, and as soon as it attacks the entrance is over. Pure functions of the time since it began.
 */
import type { SkinnedEnemy } from '../anim-table';
import type { Lay } from './overlay';

/** `rise`: out of a deep crouch. `unfold`: arms and blades out of a knot. `drop`: from above into its knees. */
export type Entrance = 'rise' | 'unfold' | 'drop';

/** What each role does when it appears in the middle of a fight, and when it is woken. */
export const SPAWNS: Readonly<Record<Exclude<SkinnedEnemy, 'understudy'>, Entrance>> = {
  standin: 'rise',
  runner: 'drop',
  enforcer: 'drop',
  heretic: 'unfold',
};
export const WAKES: Readonly<Record<Exclude<SkinnedEnemy, 'understudy'>, Entrance>> = {
  standin: 'rise',
  runner: 'unfold',
  enforcer: 'rise',
  heretic: 'unfold',
};

/** Seconds. */
export const ENTRANCE = { rise: 0.42, unfold: 0.4, drop: 0.5 } as const;
/** Height a figure drops from in metres, and seconds until it is down. */
const HEIGHT = 3.8;
export const FALLS = 0.17;
/** Seconds in which an attack or a hit ends an entrance. */
export const CUT = 0.05;

const out = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

/** Metres over the floor at `t`. */
export const heightOf = (how: Entrance, t: number): number =>
  how === 'drop' && t < FALLS ? HEIGHT * (1 - (t / FALLS) ** 2) : 0;

/** Adds the entrance at `t` seconds to `l`, `share` 0 to 1. */
export function enter(l: Lay, how: Entrance, t: number, share: number): void {
  if (how === 'drop') {
    // In the air it is stretched, on the floor it goes down into its knees and stays there for a moment.
    const down = t - FALLS;
    const k = down < 0 ? 0 : 1 - out((down - 0.1) / 0.16);
    l.sink += 0.4 * k * share;
    l.pitch += (down < 0 ? -14 : 30 * k) * share;
    l.nod += (down < 0 ? 18 : -16 * k) * share;
    const arms = down < 0 ? 26 : 16 * k;
    l.spread += arms * share;
    return;
  }
  if (how === 'rise') {
    // Holds the crouch dead still, then is up.
    const k = 1 - out((t - 0.16) / 0.16);
    l.sink += 0.42 * k * share;
    l.pitch += 38 * k * share;
    l.nod += 12 * k * share;
    l.spread -= 10 * k * share;
    return;
  }
  // Knotted, then thrown open past its stance and back.
  const k = t < 0.12 ? 1 : 1 - out((t - 0.12) / 0.09);
  const past = t < 0.12 ? 0 : Math.max(0, 1 - Math.abs(t - 0.23) / 0.11);
  l.sink += 0.16 * k * share;
  l.pitch += (28 * k - 12 * past) * share;
  l.nod += (30 * k - 16 * past) * share;
  l.spread += (-26 * k + 30 * past) * share;
}
