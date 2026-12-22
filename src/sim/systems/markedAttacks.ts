/**
 * At most a few marked attacks run around the player at once, and they start one after the other, so
 * that there is always a readable way out. Bosses and their adds count but are never held back.
 * Spec: combat-fairness.
 */
import type { World } from 'koota';

export const MAX_MARKED_ATTACKS = 3;
/** Attacks from farther away count only when they reach the player (m). */
export const MARKED_ATTACK_RANGE = 8;
/** Steps between two attack starts. */
export const MARK_GAP_STEPS = 15;

/** When the last marked attack started, per world. */
const starts = new WeakMap<World, { tick: number; bossMarks: number }>();

/** One simulation step: fill it before the enemy loop, then ask once per attack start. */
export class MarkedAttacks {
  private world: World | null = null;
  private record = { tick: Number.NEGATIVE_INFINITY, bossMarks: 0 };
  private tick = 0;
  private running = 0;
  private next = 0;
  private nextFirst = false;
  private nextHeld = -1;

  /** `bossMarks`: marked attacks that bosses run outside the enemy loop. */
  begin(world: World, tick: number, bossMarks: number): void {
    let record = starts.get(world);
    if (!record) {
      record = { tick: Number.NEGATIVE_INFINITY, bossMarks: 0 };
      starts.set(world, record);
    }
    if (bossMarks > record.bossMarks) record.tick = tick;
    record.bossMarks = bossMarks;
    this.world = world;
    this.record = record;
    this.tick = tick;
    this.running = bossMarks;
    this.next = 0;
    this.nextFirst = false;
    this.nextHeld = -1;
  }

  /** False when `begin` did not run in this step, for example while a scene holds the enemies. */
  isOpen(world: World, tick: number): boolean {
    return this.world === world && this.tick === tick;
  }

  addRunning(): void {
    this.running++;
  }

  /** An enemy that could attack in this step. `held`: steps it has already waited for a place. */
  offer(entity: number, first: boolean, held: number): void {
    if (this.nextHeld >= 0) {
      if (this.nextFirst && !first) return;
      // equal waits keep the enemy that comes first in entity order
      if (this.nextFirst === first && held <= this.nextHeld) return;
    }
    this.next = entity;
    this.nextFirst = first;
    this.nextHeld = held;
  }

  /** Whether this enemy may start now; if so, its attack is counted. */
  take(entity: number, exempt: boolean): boolean {
    if (!exempt) {
      if (this.nextHeld < 0 || this.next !== entity) return false;
      if (this.running >= MAX_MARKED_ATTACKS) return false;
      if (this.tick - this.record.tick < MARK_GAP_STEPS) return false;
    }
    this.running++;
    this.record.tick = this.tick;
    return true;
  }
}
