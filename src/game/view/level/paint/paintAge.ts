/**
 * When and in which direction paint was thrown, on a grid of one value per metre.
 *
 * R holds the time of the last throw, GB the direction as (cos 2a, sin 2a), so opposite directions are the
 * same scrape. The floor shader blends the values: paint dries from its old side to its new one.
 */
import * as THREE from 'three/webgpu';

/** Times are stored relative to an epoch that moves on, so half floats stay exact to a second. */
const EPOCH_SPAN = 900;
const NEVER = -600;

export class PaintAge {
  readonly texture: THREE.DataTexture;
  readonly cols: number;
  readonly rows: number;
  /** Time that a stored 0 stands for. */
  epoch = 0;
  dirty = false;
  private readonly born: Float32Array;
  private readonly data: Uint16Array;

  constructor(w: number, h: number) {
    this.cols = Math.max(1, Math.ceil(w));
    this.rows = Math.max(1, Math.ceil(h));
    this.born = new Float32Array(this.cols * this.rows).fill(NEVER);
    this.data = new Uint16Array(this.cols * this.rows * 4);
    const never = THREE.DataUtils.toHalfFloat(NEVER);
    for (let i = 0; i < this.data.length; i += 4) this.data[i] = never;
    this.texture = new THREE.DataTexture(
      this.data,
      this.cols,
      this.rows,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    this.texture.name = 'level-paint-age';
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
  }

  get bytes(): number {
    return this.data.byteLength;
  }

  mark(x: number, z: number, reach: number, angle: number, time: number): void {
    const { cols, rows, born, data } = this;
    const half = THREE.DataUtils.toHalfFloat;
    const c = half(Math.cos(2 * angle));
    const s = half(Math.sin(2 * angle));
    const t = half(time - this.epoch);
    const x0 = Math.max(0, Math.floor(x - reach));
    const x1 = Math.min(cols - 1, Math.floor(x + reach));
    const z0 = Math.max(0, Math.floor(z - reach));
    const z1 = Math.min(rows - 1, Math.floor(z + reach));
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        if (Math.hypot(i + 0.5 - x, j + 0.5 - z) > reach) continue;
        const n = j * cols + i;
        born[n] = time - this.epoch;
        data[n * 4] = t;
        data[n * 4 + 1] = c;
        data[n * 4 + 2] = s;
        this.dirty = true;
      }
  }

  /** Moves the epoch on when the stored times grow large. */
  rebase(time: number): void {
    const by = time - this.epoch;
    if (by >= 0 && by < EPOCH_SPAN) return;
    this.epoch = time;
    for (let n = 0; n < this.born.length; n++) {
      const t = Math.max(NEVER, (this.born[n] as number) - by);
      this.born[n] = by < 0 ? NEVER : t;
      this.data[n * 4] = THREE.DataUtils.toHalfFloat(this.born[n] as number);
    }
    this.dirty = true;
  }

  /** Seconds since paint last landed near a point. */
  at(x: number, z: number, time: number): number {
    const i = Math.min(this.cols - 1, Math.max(0, Math.floor(x)));
    const j = Math.min(this.rows - 1, Math.max(0, Math.floor(z)));
    return time - this.epoch - THREE.DataUtils.fromHalfFloat(this.data[(j * this.cols + i) * 4] as number);
  }

  dispose(): void {
    this.texture.dispose();
  }
}
