/** Short trace of something the simulation has already forgotten: a pulse, a tether, a shot. */
import type { Entity } from 'koota';

export class Afterglow<T> {
  private readonly items = new Map<Entity, { at: number; what: T }>();

  /** `seconds` is how long a trace stays. */
  constructor(private readonly seconds: number) {}

  add(e: Entity, time: number, what: T): void {
    this.items.set(e, { at: time, what });
  }

  /** Calls `draw` for every trace with its age from 0 to 1, and forgets the old ones. */
  each(time: number, draw: (what: T, age: number) => void): void {
    for (const [e, i] of this.items) {
      const age = (time - i.at) / this.seconds;
      if (age < 0 || age >= 1) this.items.delete(e);
      else draw(i.what, age);
    }
  }

  clear(): void {
    this.items.clear();
  }
}
