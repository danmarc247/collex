/**
 * A tiny pool of real point lights (2 on low, 3 on mid and high) for explosions, static bursts,
 * muzzle flashes and zaps. The lights stay in the scene at intensity 0 when idle: adding and
 * removing lights would change every lit material's program and stall the frame.
 * A new flash takes a free light, or the one closest to finishing.
 */
import * as THREE from 'three/webgpu';
import type { PoseLamp } from '../../contracts';
import { LIGHTS } from './fx-tuning';

const FLASHES = {
  ...LIGHTS,
  /** Light cone of a Prop-Tool, see heroMarks.ts. */
  strobe: { color: 0xfff0c8, intensity: 30, distance: 8, life: 0.25 },
} as const;

export type FlashKind = 'muzzle' | 'explosion' | 'static' | 'zap' | 'strobe';

interface Slot {
  light: THREE.PointLight;
  t0: number;
  life: number;
  peak: number;
}

export class FlashLights {
  readonly group = new THREE.Group();
  /** False with *Reduce flashing*: no light of the pool is ever lit. */
  enabled = true;
  private slots: Slot[] = [];
  private held = 0;

  constructor(count: number) {
    this.group.name = 'fx_lights';
    for (let i = 0; i < count; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 6, 2);
      light.castShadow = false;
      this.group.add(light);
      this.slots.push({ light, t0: -1e9, life: 1, peak: 0 });
    }
  }

  flash(kind: FlashKind, x: number, z: number, time: number, y: number = LIGHTS.height): void {
    if (this.slots.length === 0) return;
    const p = FLASHES[kind];
    let best = this.slots[0] as Slot;
    let bestLeft = Number.POSITIVE_INFINITY;
    for (const s of this.slots) {
      const left = s.t0 + s.life - time;
      if (left < bestLeft) {
        bestLeft = left;
        best = s;
      }
    }
    best.t0 = time;
    best.life = p.life;
    best.peak = p.intensity;
    best.light.color.setHex(p.color);
    best.light.distance = p.distance;
    best.light.position.set(x, y, z);
  }

  /**
   * Lends the first lamps to a posing boss, the most important first, until it is called with none. Call it before
   * `update`. Flashes of the fight end there: play stands still meanwhile.
   */
  hold(lamps: readonly PoseLamp[], time: number): void {
    const count = Math.min(lamps.length, this.slots.length);
    for (let i = 0; i < Math.max(count, this.held); i++) {
      const slot = this.slots[i] as Slot;
      const lamp = lamps[i];
      slot.t0 = lamp ? time : -1e9;
      if (!lamp) continue;
      slot.life = 1;
      slot.peak = lamp.intensity;
      slot.light.color.setHex(lamp.color);
      slot.light.distance = 9;
      slot.light.position.set(lamp.x, lamp.y, lamp.z);
    }
    this.held = count;
  }

  update(time: number): void {
    for (const [i, s] of this.slots.entries()) {
      const k = (time - s.t0) / s.life;
      s.light.intensity = (this.enabled || i < this.held) && k >= 0 && k < 1 ? s.peak * (1 - k) * (1 - k) : 0;
    }
  }

  clear(): void {
    for (const s of this.slots) {
      s.t0 = -1e9;
      s.light.intensity = 0;
    }
  }

  dispose(): void {
    for (const s of this.slots) s.light.dispose();
    this.group.removeFromParent();
  }
}
