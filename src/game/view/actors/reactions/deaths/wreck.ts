/**
 * How a body without a skeleton dies: its legs give way one after the other, the side that lost one drops,
 * then it falls, hits the floor, and jerks once more. A pure function of the steps since the death.
 * Space of all poses: on the floor below the enemy, turned with it, in the units of the kit.
 */
import * as THREE from 'three/webgpu';
import { type KitPart, moved } from '../../kits/motion';
import { strikeInto } from '../../stance/rhythm';
import type { Fall } from '../feel';

export interface Crash {
  /** Way of the last blow in the body's own frame, 0 when nobody saw it. */
  left: number;
  ahead: number;
  seed: number;
  /** Reduced motion: it only sinks to the floor, in one piece. */
  calm: boolean;
}

interface Limb {
  readonly part: number;
  /** Root, and its way out from the middle. */
  readonly x: number;
  readonly z: number;
  /** Turns its long side to x and its flat side up. */
  readonly flat: THREE.Quaternion;
  /** Height of its root when it lies flat. */
  readonly rest: number;
}

/** All in steps. The first leg goes at once; the body meets the floor at `crash` and is still at `still`. */
export const WRECK = { first: 1, last: 10, gives: 3, crash: 16, still: 21, twitch: 28, over: 32 } as const;
/** Radians and metres. */
const LURCH = 0.42;
const SAG = 0.07;
const LIES = 0.62;
const SLIDES = 0.4;
const SPIN = 1.3;
const FLY = { steps: 13, far: 0.35 } as const;
/** The box around a round body is larger than the body. */
const BOX = 0.86;

const UP = new THREE.Vector3(0, 1, 0);
const _box = new THREE.Box3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = new THREE.Quaternion();
const _end = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _held = new THREE.Matrix4();
const _inverse = new THREE.Matrix4();
const share = (steps: number, from: number, takes: number) =>
  Math.min(1, Math.max(0, (steps - from) / takes));
const hop = (k: number) => 4 * k * (1 - k);
const chance = (seed: number, n: number) => {
  const x = Math.sin(seed * 311.7 + n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export class Wreck {
  private readonly limbs: Limb[] = [];
  private readonly limbOf: (Limb | null)[];
  /** The body without its limbs. */
  private readonly trunk = new THREE.Box3();
  /** Its outermost corners from the middle, for a build that lies on them. */
  private readonly corners: THREE.Vector3[] = [];

  constructor(
    private readonly parts: readonly KitPart[],
    geometryOf: (part: KitPart) => THREE.BufferGeometry,
    private readonly middle: number,
    private readonly lowest: number,
    /** The way its build goes down, null for the usual one. */
    private readonly way: Fall | null = null,
  ) {
    this.limbOf = parts.map((part, i) => {
      const g = geometryOf(part);
      if (!g.boundingBox) g.computeBoundingBox();
      const box = g.boundingBox as THREE.Box3;
      if (part.lamp || !part.motion || part.motion.type === 'slide') {
        this.trunk.union(_box.copy(box).applyMatrix4(part.local));
        if (way && !part.lamp) this.corners.push(...outermost(g, part.local, middle));
        return null;
      }
      const limb = limbFrom(i, part, box);
      this.limbs.push(limb);
      return limb;
    });
    if (this.trunk.isEmpty())
      this.trunk.set(new THREE.Vector3(-0.3, middle, -0.3), new THREE.Vector3(0.3, middle, 0.3));
  }

  /** Step at which a limb comes off: those on the struck side first. */
  private gives(limb: Limb, how: Crash): number {
    let rank = 0;
    const own = limbKey(limb, how);
    for (const l of this.limbs) if (l !== limb && limbKey(l, how) < own) rank++;
    const gap = Math.min(3, (WRECK.last - WRECK.first) / Math.max(1, this.limbs.length - 1));
    return WRECK.first + rank * gap;
  }

  /** Place of the body. */
  body(steps: number, how: Crash, out: THREE.Matrix4): THREE.Matrix4 {
    if (how.calm) {
      const k = share(steps, 0, WRECK.crash);
      return out.makeTranslation(0, -this.lowest * k * k, 0);
    }
    if (this.way) return this.goesOver(steps, how, this.way, out);
    let pitch = 0;
    let roll = 0;
    let sag = 0;
    for (const l of this.limbs) {
      const k = strikeInto(steps - this.gives(l, how), WRECK.gives);
      const far = Math.hypot(l.x, l.z) || 1;
      pitch += (l.z / far) * LURCH * k;
      roll -= (l.x / far) * LURCH * k;
      sag += SAG * k;
    }
    // Where it ends up lying: tipped over the way of the blow, or to a side of its own.
    const blown = Math.hypot(how.left, how.ahead) > 0.1;
    const side = how.seed * Math.PI * 2;
    const left = blown ? how.left : Math.sin(side);
    const ahead = blown ? how.ahead : Math.cos(side);
    const down = share(steps, WRECK.last - 2, WRECK.crash - WRECK.last + 2);
    const late = Math.round(chance(how.seed, 7) * 3);
    const jerk = hop(share(steps, WRECK.twitch - late, 3));
    const bounce = hop(share(steps, WRECK.crash, WRECK.still - WRECK.crash));
    const lies = LIES * (0.7 + 0.5 * chance(how.seed, 3));
    pitch += (ahead * lies - pitch) * down + ahead * (0.16 * bounce + 0.09 * jerk);
    roll += (-left * lies - roll) * down - left * (0.16 * bounce + 0.09 * jerk);
    const turn =
      (how.seed < 0.5 ? 1 : -1) * SPIN * (0.4 + chance(how.seed, 5)) * share(steps, 0, WRECK.crash);
    const slide = SLIDES * strikeInto(share(steps, 0, WRECK.crash), 0.9) * (blown ? 1 : 0);
    _q.setFromEuler(_e.set(pitch, turn, roll));
    const floor = this.floor(_q);
    const y = this.middle - sag + (floor - this.middle + sag) * down * down + 0.07 * bounce + 0.02 * jerk;
    out.compose(_p.set(how.left * slide, Math.max(floor, y), how.ahead * slide), _q, _s.setScalar(1));
    return out.multiply(_m.makeTranslation(0, -this.middle, 0));
  }

  /** A build of its own: it drops, meets the floor, and goes over. */
  private goesOver(steps: number, how: Crash, way: Fall, out: THREE.Matrix4): THREE.Matrix4 {
    const blown = Math.hypot(how.left, how.ahead) > 0.1;
    const side = how.seed * Math.PI * 2;
    const left = way.to?.[0] ?? (blown ? how.left : Math.sin(side));
    const ahead = way.to?.[1] ?? (blown ? how.ahead : Math.cos(side));
    const [from, to] = way.topples;
    const over = share(steps, from, to - from);
    const last = Math.max(way.lands, to);
    const rocks = hop(share(steps, last, WRECK.over - last)) * 0.07;
    const lies = way.over * over * over - rocks;
    const spun = 1 - (1 - share(steps, 0, last)) ** 2;
    _q.setFromEuler(_e.set(ahead * lies, 0, -left * lies));
    // About itself first, then over: a post turns while it falls.
    _q.multiply(_end.setFromAxisAngle(UP, (how.seed < 0.5 ? 1 : -1) * way.spin * spun));
    const down = share(steps, 0, way.lands) ** 2;
    const bounce = hop(share(steps, way.lands, 4)) * 0.05;
    const y = this.middle + (this.rests(_q) - this.middle) * down + bounce;
    const slide = SLIDES * spun * (blown ? 1 : 0);
    out.compose(_p.set(how.left * slide, y, how.ahead * slide), _q, _s.setScalar(1));
    return out.multiply(_m.makeTranslation(0, -this.middle, 0));
  }

  /** Height of the middle at which the turned body touches the floor. */
  private floor(q: THREE.Quaternion): number {
    const { min, max } = this.trunk;
    let low = 0;
    for (let i = 0; i < 8; i++) {
      _p.set(i & 1 ? max.x : min.x, (i & 2 ? max.y : min.y) - this.middle, i & 4 ? max.z : min.z);
      low = Math.min(low, _p.applyQuaternion(q).y);
    }
    return -low * BOX;
  }

  /** The same for a build that lies on its real corners. */
  private rests(q: THREE.Quaternion): number {
    let low = 0;
    for (const c of this.corners) low = Math.min(low, _p.copy(c).applyQuaternion(q).y);
    return -low;
  }

  /** Places of all parts on the body, for a body at `at`. `t`: the clock of their own movement. */
  pose(steps: number, how: Crash, t: number, at: THREE.Matrix4, out: readonly THREE.Matrix4[]): void {
    _inverse.copy(at).invert();
    for (let i = 0; i < this.parts.length; i++) {
      const local = moved(this.parts[i] as KitPart, t, out[i] as THREE.Matrix4);
      const limb = this.limbOf[i];
      if (!limb || how.calm) continue;
      const since = steps - this.gives(limb, how);
      if (since <= 0) continue;
      local.premultiply(this.body(steps - since, how, _held));
      this.fly(limb, since, how, local).premultiply(_inverse);
    }
  }

  /** A limb that came off `since` steps ago at `from`: thrown out, flat on the floor, dead still. */
  private fly(limb: Limb, since: number, how: Crash, from: THREE.Matrix4): THREE.Matrix4 {
    from.decompose(_p, _q, _s);
    const k = share(since, 0, FLY.steps);
    const wild = chance(how.seed, limb.part + 11) - 0.5;
    const way = Math.atan2(limb.x, limb.z) + wild * 1.6;
    const far = FLY.far * (0.6 + Math.abs(wild)) * k;
    _end.setFromAxisAngle(UP, way - Math.PI / 2).multiply(limb.flat);
    const rest = limb.rest * _s.x;
    _p.x += Math.sin(way) * far + how.left * 0.25 * k;
    _p.z += Math.cos(way) * far + how.ahead * 0.25 * k;
    _p.y += (rest - _p.y) * k * k + 0.05 * hop(share(since, FLY.steps, 4));
    return from.compose(_p, _q.slerp(_end, k), _s);
  }
}

/** The corners that lie farthest out, one for each of 26 ways. */
function outermost(g: THREE.BufferGeometry, local: THREE.Matrix4, middle: number): THREE.Vector3[] {
  const at = g.getAttribute('position');
  const best = new Map<number, { far: number; v: THREE.Vector3 }>();
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).applyMatrix4(local);
    v.y -= middle;
    for (let k = 0; k < 27; k++) {
      const [x, y, z] = [(k % 3) - 1, (Math.floor(k / 3) % 3) - 1, Math.floor(k / 9) - 1];
      const far = (v.x * x + v.y * y + v.z * z) / (Math.hypot(x, y, z) || 1);
      const was = best.get(k);
      if (!was) best.set(k, { far, v: v.clone() });
      else if (far > was.far) {
        was.far = far;
        was.v.copy(v);
      }
    }
  }
  return [...best.values()].map((b) => b.v);
}

function limbKey(l: Limb, how: Crash): number {
  return l.x * how.left + l.z * how.ahead + chance(how.seed, l.part) * 0.04;
}

function limbFrom(part: number, from: KitPart, box: THREE.Box3): Limb {
  const size = box.getSize(new THREE.Vector3());
  const thin = size.x <= size.y && size.x <= size.z ? 'x' : size.y <= size.z ? 'y' : 'z';
  const up = new THREE.Vector3();
  up[thin] = 1;
  const along = box.getCenter(new THREE.Vector3());
  along[thin] = 0;
  if (along.lengthSq() < 1e-6) along[thin === 'x' ? 'z' : 'x'] = 1;
  along.normalize();
  const flat = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(along, up, along.clone().cross(up)),
  );
  const e = from.local.elements;
  return { part, x: e[12] as number, z: e[14] as number, flat: flat.invert(), rest: -box.min[thin] };
}
