/**
 * Light pool: a fixed set of real PointLights (no shadows) lent to the level lights nearest the
 * camera focus.
 *
 * The pool size never changes (changing the light count would recompile every material).
 * Each frame the nearest lights are chosen with hysteresis (a light already lit keeps a few
 * metres of advantage); a slot whose light dropped out fades to black, switches, and fades in,
 * so reassignment never pops. `weights[i]` tells other effects how much real light level light
 * `i` currently gets (the glow pools dim where a real light already shines).
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level/schema';
import { LIGHT_POOL } from '../tuning';

export class LightPool {
  readonly lights: THREE.PointLight[] = [];
  /** Real-light weight 0..1 per level light. */
  readonly weights: Float32Array;
  private readonly slotLight: Int32Array;
  private readonly slotApplied: Int32Array;
  private readonly slotWeight: Float32Array;
  private readonly best: Int32Array;
  private readonly bestScore: Float32Array;
  private readonly taken: Uint8Array;
  private readonly heldFlags: Uint8Array;
  private readonly wantedFlags: Uint8Array;
  private readonly gradeColorObj: THREE.Color | null;
  private first = true;

  constructor(
    private readonly level: Level,
    size: number,
    parent: THREE.Object3D,
    private readonly intensityMult = 1,
    gradeColor: number | null = null,
  ) {
    const n = Math.max(0, size);
    for (let i = 0; i < n; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 8, LIGHT_POOL.decay);
      p.name = `pool-light-${i}`;
      p.castShadow = false;
      parent.add(p);
      this.lights.push(p);
    }
    this.weights = new Float32Array(level.lights.length);
    this.slotLight = new Int32Array(n).fill(-1);
    this.slotApplied = new Int32Array(n).fill(-1);
    this.slotWeight = new Float32Array(n);
    this.best = new Int32Array(n);
    this.bestScore = new Float32Array(n);
    this.taken = new Uint8Array(level.lights.length);
    this.heldFlags = new Uint8Array(level.lights.length);
    this.wantedFlags = new Uint8Array(level.lights.length);
    this.gradeColorObj = gradeColor !== null ? new THREE.Color(gradeColor) : null;
  }

  update(levels: Float32Array, fx: number, fz: number, dt: number): void {
    const n = this.lights.length;
    const all = this.level.lights;
    if (n === 0) return;
    this.heldFlags.fill(0);
    for (let s = 0; s < n; s++) {
      const li = this.slotLight[s] ?? -1;
      if (li >= 0) this.heldFlags[li] = 1;
    }
    // 1. Top-n nearest (with hysteresis) by insertion into a small sorted list.
    let count = 0;
    for (let i = 0; i < all.length; i++) {
      const l = all[i];
      if (!l) continue;
      let d = Math.hypot(l.x - fx, l.z - fz) - l.radius * 0.25;
      if (this.heldFlags[i] === 1) d -= LIGHT_POOL.hysteresis;
      if (count < n) {
        let j = count++;
        while (j > 0 && (this.bestScore[j - 1] ?? 0) > d) {
          this.bestScore[j] = this.bestScore[j - 1] ?? 0;
          this.best[j] = this.best[j - 1] ?? 0;
          j--;
        }
        this.bestScore[j] = d;
        this.best[j] = i;
      } else if (d < (this.bestScore[n - 1] ?? 0)) {
        let j = n - 1;
        while (j > 0 && (this.bestScore[j - 1] ?? 0) > d) {
          this.bestScore[j] = this.bestScore[j - 1] ?? 0;
          this.best[j] = this.best[j - 1] ?? 0;
          j--;
        }
        this.bestScore[j] = d;
        this.best[j] = i;
      }
    }
    // 2. Keep slots whose light is still wanted.
    this.taken.fill(0);
    this.wantedFlags.fill(0);
    for (let k = 0; k < count; k++) {
      const bi = this.best[k] ?? -1;
      if (bi >= 0) this.wantedFlags[bi] = 1;
    }
    for (let s = 0; s < n; s++) {
      const li = this.slotLight[s] ?? -1;
      if (li >= 0 && this.wantedFlags[li] === 1) this.taken[li] = 1;
    }
    // 3. Fade, switch, fade in.
    const step = this.first ? 1 : dt / LIGHT_POOL.fade;
    for (let s = 0; s < n; s++) {
      let li = this.slotLight[s] ?? -1;
      let w = this.slotWeight[s] ?? 0;
      const keep = li >= 0 && this.taken[li] === 1 && this.wantedFlags[li] === 1;
      if (keep) {
        w = Math.min(1, w + step);
      } else {
        w = Math.max(0, w - step);
        if (w <= 0 || this.first) {
          li = -1;
          for (let k = 0; k < count; k++) {
            const cand = this.best[k] ?? -1;
            if (cand >= 0 && this.taken[cand] === 0) {
              li = cand;
              this.taken[cand] = 1;
              break;
            }
          }
          w = this.first && li >= 0 ? 1 : 0;
        }
      }
      this.slotLight[s] = li;
      this.slotWeight[s] = w;
    }
    this.first = false;
    // 4. Apply (only write static light properties when the slot assignment changes).
    this.weights.fill(0);
    for (let s = 0; s < n; s++) {
      const p = this.lights[s];
      if (!p) continue;
      const li = this.slotLight[s] ?? -1;
      const l = li >= 0 ? all[li] : undefined;
      const w = this.slotWeight[s] ?? 0;
      if (!l) {
        p.intensity = 0;
        this.slotApplied[s] = -1;
        continue;
      }
      this.weights[li] = w;
      if (this.slotApplied[s] !== li) {
        this.slotApplied[s] = li;
        p.position.set(l.x, Math.max(0.4, l.y - 0.15), l.z);
        p.color.setHex(l.color);
        if (this.gradeColorObj !== null) {
          p.color.lerp(this.gradeColorObj, 0.32);
        }
        p.distance = l.radius * LIGHT_POOL.distanceScale;
      }
      p.intensity = l.intensity * LIGHT_POOL.intensityScale * this.intensityMult * (levels[li] ?? 1) * w;
    }
  }

  dispose(): void {
    for (const p of this.lights) {
      p.removeFromParent();
      p.dispose();
    }
    this.lights.length = 0;
  }
}
