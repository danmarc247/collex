/**
 * Short-lived flat effects that live a fixed time after an event:
 * - swing trails: a bright annulus ribbon swept along the weapon arc at chest height, in the paint
 *   colour of the swing, gone in about ten frames
 * - shock rings: a thin circle racing outward on the floor (explosions, slams, static, elites,
 *   dodges, the exit opening)
 * Both write into the additive decal batch; storage is a fixed pool.
 */
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { SWING } from './fx-tuning';
import { SHOCK } from './shockRings.data';

interface Trail {
  kind: 0 | 1; // 0 swing, 1 shock
  x: number;
  y: number;
  z: number;
  angle: number;
  arc: number;
  range: number;
  color: number;
  t0: number;
  life: number;
  gain: number;
  inner: number;
  /** 1: swept from the right to the left, -1: from the left, as K-04 swings the hammer. */
  way: 1 | -1;
  /** Size of a ring that only fades, 0 to 1 of its full size. 0: it runs outward. */
  still: number;
}

const POOL = 96;

export type ShockKind = keyof typeof SHOCK;

export class Trails {
  private list: Trail[] = [];
  private free: Trail[] = [];
  private spec = decalSpec();

  constructor() {
    for (let i = 0; i < POOL; i++) {
      this.free.push({
        kind: 0,
        x: 0,
        y: 0,
        z: 0,
        angle: 0,
        arc: 0,
        range: 1,
        color: 0,
        t0: 0,
        life: 1,
        gain: 1,
        inner: 0.4,
        still: 0,
        way: 1,
      });
    }
  }

  get count(): number {
    return this.list.length;
  }

  private take(): Trail | undefined {
    return this.free.pop() ?? this.list.shift();
  }

  swing(x: number, z: number, angle: number, arc: number, range: number, weapon: string, time: number): void {
    const t = this.take();
    if (!t) return;
    t.kind = 0;
    t.x = x;
    t.y = SWING.height;
    t.z = z;
    t.angle = angle;
    t.way = weapon === 'halberd' ? -1 : 1;
    t.arc = Math.min(Math.PI * 2, Math.max(0.3, arc));
    t.range = Math.max(0.8, range);
    t.color = SWING.color[weapon] ?? SWING.color.halberd ?? 0xffffff;
    t.t0 = time;
    t.life = SWING.life;
    t.gain = SWING.gain;
    t.inner = SWING.inner;
    this.list.push(t);
  }

  shock(kind: ShockKind, x: number, z: number, radius: number, time: number, still = false): void {
    const t = this.take();
    if (!t) return;
    const s = SHOCK[kind];
    t.kind = 1;
    t.x = x;
    t.y = 0.05;
    t.z = z;
    t.angle = 0;
    t.arc = Math.PI * 2;
    t.range = Math.max(0.5, radius) * s.radius;
    t.color = s.color;
    t.t0 = time;
    t.life = s.life;
    t.gain = s.gain;
    t.inner = 0.06;
    t.still = still ? ('rest' in s ? s.rest : 0.5) : 0;
    this.list.push(t);
  }

  update(time: number, batch: DecalBatch): void {
    const s = this.spec;
    let i = 0;
    while (i < this.list.length) {
      const t = this.list[i] as Trail;
      const k = (time - t.t0) / t.life;
      if (k >= 1 || k < -0.5) {
        this.list.splice(i, 1);
        this.free.push(t);
        continue;
      }
      const u = Math.max(0, k);
      s.x = t.x;
      s.y = t.y;
      s.z = t.z;
      s.angle = t.angle;
      s.sx = t.range;
      s.sz = t.range;
      s.color.setHex(t.color);
      s.flash = 0;
      s.stripes = 0;
      s.sides = 0;
      s.gain = t.gain;
      if (t.kind === 0) {
        s.shape = DECAL.band;
        s.sx = t.range * t.way;
        s.arc = t.arc;
        s.inner = t.inner;
        // Sweep through the arc quickly, then let the whole ribbon fade.
        s.fill = Math.min(1, u / SWING.sweep) * 1.05;
        s.alpha = SWING.alpha * (u < SWING.sweep ? 1 : 1 - (u - SWING.sweep) / (1 - SWING.sweep));
      } else {
        s.shape = DECAL.ring;
        s.arc = Math.PI * 2;
        // Ease-out expansion, ring fades and thins as it grows.
        const e = t.still || 1 - (1 - u) * (1 - u);
        s.fill = 0.12 + 0.86 * e;
        s.inner = t.inner * (1.6 - u);
        s.alpha = 1 - u;
      }
      batch.push(s);
      i++;
    }
  }

  clear(): void {
    while (this.list.length) this.free.push(this.list.pop() as Trail);
  }
}
