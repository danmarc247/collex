/** Movement of kit parts, and the clock that drives it. */

import * as THREE from 'three/webgpu';

export interface Motion {
  readonly type: 'spin' | 'swing' | 'slide';
  readonly axis: readonly [number, number, number];
  readonly speed: number;
  readonly amplitude: number;
}

export interface KitPart {
  readonly key: string;
  /** Bone name without dots, as the loader delivers it; `body` for enemies that fly. */
  readonly bone: string;
  readonly local: THREE.Matrix4;
  readonly color: THREE.Color;
  /** Glows: it stays visible on a cloaked figure. */
  readonly lamp?: boolean;
  readonly motion: (Omit<Motion, 'axis'> & { readonly axis: THREE.Vector3 }) | null;
}

export type KitState = 'live' | 'frozen' | 'dead';

const FALL_SECONDS = 16 / 60;
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

/** The part's own movement at `t`, on top of its place: see the head of forge-enemy-kits.mjs. */
export function moved(part: KitPart, t: number, out: THREE.Matrix4): THREE.Matrix4 {
  const m = part.motion;
  if (!m) return out.copy(part.local);
  if (m.type === 'slide') {
    _v.copy(m.axis).multiplyScalar(m.amplitude * Math.sin(m.speed * t));
    _m.makeTranslation(_v);
  } else {
    const angle = m.type === 'spin' ? m.speed * t : m.amplitude * Math.sin(m.speed * t);
    _m.makeRotationAxis(m.axis, angle);
  }
  return out.multiplyMatrices(part.local, _m);
}

/** Time that stands still while an enemy is frozen or dead. */
export class Clock {
  private last = Number.NaN;
  private t: number;
  /** Seconds since the death, 0 while alive. */
  private dead = 0;
  constructor(phase: number) {
    this.t = phase;
  }
  advance(time: number, state: KitState): number {
    const dt = Number.isNaN(this.last) ? 0 : Math.max(0, time - this.last);
    this.last = time;
    if (state === 'live') this.t += dt;
    this.dead = state === 'dead' ? this.dead + dt : 0;
    return this.t;
  }
  /** How far a dead flyer has sunk, 0 to 1. */
  get fallen(): number {
    const f = Math.min(1, this.dead / FALL_SECONDS);
    return f * f;
  }
}
