/** Decides which ailment that starts on an enemy is named in the world. Pure; the text layer draws. */
import { AILMENT_BIT, type EnemyAilmentId } from '../../../../shared/ailments';

export type NamedAilment = Exclude<EnemyAilmentId, 'cryo'>;

export const AILMENT_CALLOUT = {
  /** Seconds between two callouts of one enemy. */
  perEnemy: 3,
  /** Seconds between any two callouts. With `life` this keeps at most three on screen. */
  gap: 0.35,
  /** Seconds a callout shows (worldText.ts, style `ailment`). */
  life: 0.9,
} as const;

interface Started {
  readonly entity: number;
  readonly ailment: EnemyAilmentId;
  readonly stacks: number;
}
interface Target {
  readonly ailments: number;
  readonly position: { readonly x: number; readonly z: number };
}

export class AilmentCallouts {
  private waiting: { entity: number; ailment: NamedAilment }[] = [];
  private readonly shownAt = new Map<number, number>();
  private last = Number.NEGATIVE_INFINITY;

  note({ entity, ailment, stacks }: Started): void {
    if (stacks === 1 && ailment !== 'cryo') this.waiting.push({ entity, ailment });
  }

  /** Once per frame: shows at most one and forgets the rest, since a late callout says nothing. */
  flush(
    time: number,
    find: (entity: number) => Target | undefined,
    show: (ailment: NamedAilment, x: number, z: number) => void,
  ): void {
    if (this.waiting.length === 0) return;
    if (time - this.last >= AILMENT_CALLOUT.gap) {
      for (const [entity, at] of this.shownAt)
        if (time - at >= AILMENT_CALLOUT.perEnemy) this.shownAt.delete(entity);
      for (const { entity, ailment } of this.waiting) {
        if (this.shownAt.has(entity)) continue;
        const target = find(entity);
        // A combo may have used the ailment up in the same step, or the enemy is dead.
        if (!target || (target.ailments & AILMENT_BIT[ailment]) === 0) continue;
        show(ailment, target.position.x, target.position.z);
        this.shownAt.set(entity, time);
        this.last = time;
        break;
      }
    }
    this.waiting.length = 0;
  }

  clear(): void {
    this.waiting.length = 0;
    this.shownAt.clear();
    this.last = Number.NEGATIVE_INFINITY;
  }
}
