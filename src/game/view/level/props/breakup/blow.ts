/** What broke an object, read from the events around the break, and the speed it gives every piece. */
import * as THREE from 'three/webgpu';
import type { SimEvent } from '../../../../../sim/world/events';
import type { ViewRng } from '../../rng';
import type { Body } from './body';

export type BlowKind = 'heavy' | 'light' | 'shot' | 'dash' | 'blast' | 'burst';
export interface Blow {
  readonly kind: BlowKind;
  /** Level direction, away from what hit it. An explosion takes it from its middle for each piece. */
  readonly dx: number;
  readonly dz: number;
}

/** Metres per second along the blow, up, away from the middle of the object, and turns in radians per second. */
export const FORCE: Record<BlowKind, { along: number; up: number; apart: number; spin: number }> = {
  heavy: { along: 6.2, up: 1.5, apart: 1.3, spin: 9 },
  light: { along: 3.6, up: 1.3, apart: 1.1, spin: 6 },
  shot: { along: 4.2, up: 1.5, apart: 1, spin: 8 },
  dash: { along: 4.4, up: 1, apart: 1.6, spin: 6 },
  blast: { along: 5.4, up: 4, apart: 1.4, spin: 10 },
  burst: { along: 0, up: 3.4, apart: 5, spin: 9 },
};
const CALM = { along: 0.36, up: 0.2, spin: 0.25 } as const;

/** Seconds a movement may lie back and still be what broke the object. */
const RECENT = { swing: 0.2, dodge: 0.4, shot: 0.9 } as const;
const HEAVY = new Set(['halberd']);

interface Seen {
  readonly e: Extract<SimEvent, { type: 'swing' | 'dodge' | 'shot' }>;
  readonly time: number;
}

const from = (kind: BlowKind, x: number, z: number, ox: number, oz: number): Blow => {
  const [dx, dz] = [x - ox, z - oz];
  const d = Math.hypot(dx, dz);
  return d < 0.05 ? { kind, dx: 0, dz: 1 } : { kind, dx: dx / d, dz: dz / d };
};

export class Blows {
  private seen: Seen[] = [];

  /** Keeps the movements of this picture. Call it before asking about its breaks. */
  note(events: readonly SimEvent[], time: number): void {
    this.seen = this.seen.filter((s) => time - s.time < 1 && time >= s.time);
    for (const e of events)
      if (e.type === 'swing' || e.type === 'dodge' || e.type === 'shot') this.seen.push({ e, time });
  }

  /** What broke the object at (x, z), whose break is event `at` of this picture. */
  of(
    events: readonly SimEvent[],
    at: number,
    kind: string,
    x: number,
    z: number,
    time: number,
    focus: { x: number; z: number },
  ): Blow {
    // Objects caught by an explosion break right after it.
    for (let i = at - 1; i >= 0; i--) {
      const e = events[i];
      if (e?.type === 'explosion' && Math.hypot(x - e.x, z - e.z) <= e.radius + 0.6)
        return from('blast', x, z, e.x, e.z);
    }
    if (kind === 'barrel_red') return { kind: 'burst', dx: 0, dz: 0 };
    for (let i = this.seen.length - 1; i >= 0; i--) {
      const { e, time: then } = this.seen[i] as Seen;
      const age = time - then;
      const [dx, dz] = [x - e.x, z - e.z];
      const far = Math.hypot(dx, dz);
      if (e.type === 'swing' && age <= RECENT.swing && far < e.range + 1) {
        const away = from(HEAVY.has(e.weapon) ? 'heavy' : 'light', x, z, e.x, e.z);
        // Half where the weapon points, half away from the hand.
        const [ax, az] = [away.dx + Math.sin(e.angle), away.dz + Math.cos(e.angle)];
        const d = Math.hypot(ax, az);
        return d < 0.1 ? away : { kind: away.kind, dx: ax / d, dz: az / d };
      }
      if (e.type === 'dodge' && age <= RECENT.dodge && far < 3)
        return { kind: 'dash', dx: Math.sin(e.angle), dz: Math.cos(e.angle) };
      if (e.type === 'shot' && age <= RECENT.shot) {
        const along = dx * Math.sin(e.angle) + dz * Math.cos(e.angle);
        // A shotgun spreads: the farther away, the wider.
        if (along > 0 && Math.sqrt(Math.max(0, far * far - along * along)) < 0.9 + along * 0.25)
          return from('shot', x, z, e.x, e.z);
      }
    }
    return from('light', x, z, focus.x, focus.z);
  }
}

const offset = new THREE.Vector3();
const spin = new THREE.Vector3();

/** Gives the pieces of one object their speed. They stand where they were in it, around (x, z). */
export function launch(
  bodies: readonly Body[],
  blow: Blow,
  x: number,
  z: number,
  high: number,
  draw: ViewRng,
): void {
  const force = FORCE[blow.kind];
  const wide = Math.max(0.25, ...bodies.map((b) => Math.hypot(b.at.x - x, b.at.z - z)));
  for (const b of bodies) {
    const weight = b.piece?.weight ?? 0;
    offset.set(b.at.x - x, 0, b.at.z - z);
    const middle = offset.length();
    if (middle > 0.04) offset.divideScalar(middle);
    else offset.set(draw() - 0.5, 0, draw() - 0.5).normalize();
    const top = Math.min(1, b.at.y / Math.max(high, 0.3));
    // Heavy things are slower, what stands high is hit harder.
    let along = force.along * (1.12 - 0.5 * weight) * (0.62 + 0.5 * top) * (0.8 + 0.4 * draw());
    let up = force.up * (1.1 - 0.45 * weight) * (0.55 + 0.6 * top) * (0.7 + 0.6 * draw());
    let rate = force.spin * (1.1 - 0.6 * weight);
    if (blow.kind === 'shot') {
      // The bullet tears off the side it meets; the rest falls down where it stood.
      const facing = -(offset.x * blow.dx + offset.z * blow.dz) * (middle / wide);
      const torn = Math.min(1, Math.max(0.16, facing * 0.9 + top * 0.55));
      along *= torn;
      up *= torn;
      rate *= 0.3 + torn * 0.7;
    }
    if (b.piece?.chip) up *= 1.3;
    // The lid of a bursting barrel goes up.
    if (blow.kind === 'burst' && top > 0.8 && middle < 0.12) up *= 1.45;
    const apart = force.apart * (0.5 + 0.7 * draw()) * (1.1 - 0.5 * weight);
    const aside = (draw() - 0.5) * 0.3 * along;
    b.speed.set(
      blow.dx * along - blow.dz * aside + offset.x * apart,
      up,
      blow.dz * along + blow.dx * aside + offset.z * apart,
    );
    // It topples forward over its lower edge, with a turn of its own.
    spin.set(b.speed.z, 0, -b.speed.x).normalize();
    b.spin.copy(spin).multiplyScalar(rate * (0.5 + 0.7 * draw()));
    b.spin.x += (draw() - 0.5) * rate * 0.7;
    b.spin.y += (draw() - 0.5) * rate * 0.9;
    b.spin.z += (draw() - 0.5) * rate * 0.7;
    if (b.calm) {
      b.speed.x *= CALM.along;
      b.speed.z *= CALM.along;
      b.speed.y *= CALM.up;
      b.spin.multiplyScalar(CALM.spin);
    }
  }
}
