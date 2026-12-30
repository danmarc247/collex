/** Which enemy a held attack button goes on hitting. Reads positions only; the simulation never sees it. */

export interface LockTarget {
  readonly id: number;
  readonly x: number;
  readonly z: number;
}

interface Point {
  readonly x: number;
  readonly z: number;
}

export interface AttackLockInput {
  readonly held: boolean;
  /** The button went down this frame. */
  readonly pressed: boolean;
  /** The stand-still key is held. */
  readonly stand: boolean;
  /** Living enemy under the cursor. */
  readonly hover: LockTarget | null;
  readonly cursor: Point;
  readonly hero: Point;
  /** Weapon reach in metres. */
  readonly reach: number;
  /** Living enemies. */
  readonly enemies: Iterable<LockTarget>;
}

export type AttackOrder =
  /** The button did not go down on an enemy: the cursor decides. */
  | { readonly kind: 'free' }
  | { readonly kind: 'attack' | 'approach'; readonly target: LockTarget }
  /** Nobody left, or the stand-still key is held: attack towards the cursor without walking. */
  | { readonly kind: 'stand' };

export const LOCK_ESCAPE_M = 3;
export const LOCK_NEXT_M = 1;

const FREE: AttackOrder = { kind: 'free' };
const STAND: AttackOrder = { kind: 'stand' };
const distSq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

export function createAttackLock(): { update(input: AttackLockInput): AttackOrder } {
  let locked = false;
  let targetId: number | null = null;
  /** The escape distance counts only once the target was in reach: a far enemy may be clicked and walked to. */
  let reached = false;

  return {
    update({ held, pressed, stand, hover, cursor, hero, reach, enemies }) {
      if (!held) {
        locked = false;
        return FREE;
      }
      if (pressed) {
        locked = hover !== null;
        targetId = hover?.id ?? null;
        reached = false;
      }
      if (stand) return STAND;
      if (!locked) return FREE;
      if (targetId === null) return STAND;

      let target: LockTarget | null = null;
      let next: LockTarget | null = null;
      let nextD = Number.POSITIVE_INFINITY;
      for (const e of enemies) {
        const d = distSq(e, hero);
        if (e.id === targetId && (!reached || d <= (reach + LOCK_ESCAPE_M) ** 2)) {
          target = e;
          break;
        }
        if (d > (reach + LOCK_NEXT_M) ** 2) continue;
        const c = distSq(e, cursor);
        if (c < nextD) {
          next = e;
          nextD = c;
        }
      }
      if (!target) {
        target = next;
        targetId = next?.id ?? null;
        reached = next !== null;
      }
      if (!target) return STAND;
      if (distSq(target, hero) > reach * reach) return { kind: 'approach', target };
      reached = true;
      return { kind: 'attack', target };
    },
  };
}
