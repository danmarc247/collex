/** The few lines between the actors and their reactions. */
import type { EnemyKind } from '../../../../sim/level';
import { type NavGrid, walkable } from '../../../../sim/world/nav';
import type { CharacterRig } from '../character';
import type { Stance } from '../stance';
import { feelOf } from './feel';
import { Floating } from './floating';
import { Reactions, type Room } from './index';

/** Minor enemies react. A boss has a body of its own; heroes and people keep their motion. */
export function reactionsFor(
  rig: CharacterRig,
  kind: EnemyKind | null,
  seed: number,
  upright: boolean,
  flies: boolean,
  calm: () => boolean,
  kit: string | null = null,
): { reactions: Reactions | null; floating: Floating | null } {
  if (!kind || kind === 'drone' || kind === 'understudy') return { reactions: null, floating: null };
  if (flies) {
    const floating = new Floating(calm);
    floating.feel = feelOf(kit);
    return { reactions: null, floating };
  }
  return { reactions: new Reactions(rig, kind, seed, upright, calm, kit), floating: null };
}

/** What moves the bones after each update of the mixer, or null. The order is explained in actorLifecycle.ts. */
export function layered(rig: CharacterRig, stance: Stance | null, reactions: Reactions | null) {
  if (!stance && !reactions) return null;
  return (dt: number) => {
    stance?.update(dt, rig.speedNow);
    reactions?.update(dt);
    stance?.seal();
  };
}

/** Metres between two looks at the floor. */
const LOOK = 0.25;
/** Free floor along a line, from the map that the enemies walk by. */
export const roomIn =
  (nav: () => NavGrid | null): Room =>
  (x, z, dx, dz, far) => {
    const grid = nav();
    if (!grid) return 0;
    for (let d = LOOK; d <= far; d += LOOK) if (!walkable(grid, x + dx * d, z + dz * d)) return d - LOOK;
    return far;
  };

/** Frames after a level has begun in which figures only take their places. */
const SETTLES = 30;
/** Farther than this (m) from the focus a new figure has walked into view; it was not spawned there. */
const NEAR = 20;

/** Tells an enemy that the simulation has just put into the fight from one that came into view. */
export class Arrivals {
  private level: unknown = null;
  private since = 0;

  frame(level: unknown, frameNo: number): void {
    if (level === this.level) return;
    this.level = level;
    this.since = frameNo;
  }

  spawned(frameNo: number, awake: boolean, dist2: number): boolean {
    return awake && dist2 < NEAR * NEAR && frameNo - this.since > SETTLES;
  }
}
