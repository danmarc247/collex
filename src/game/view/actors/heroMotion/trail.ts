/**
 * What hangs on K-04 and is not cloth: the two antennas, the hoses at the neck and the pack. Each group of corners swings on
 * one spring against the way its bone is thrown, the more the farther out a corner lies. The corners are few and stay in the
 * geometry of the body, so nothing is drawn twice and the contour, which shares them, comes along.
 */
import * as THREE from 'three/webgpu';
import type { HeroBoneName } from '../hero-rig';
import type { HeroBones } from './solver';

interface Hangs {
  readonly bone: HeroBoneName;
  /** Corners that belong to it, by their place in the rest pose, and how much each gives way, 0 to 1. */
  readonly gives: (x: number, y: number, z: number) => number;
  readonly bends: readonly [perSecond: number, damp: number, takes: number, most: number];
}
const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const HANGS: readonly Hangs[] = [
  {
    bone: 'head',
    gives: (_x, y, z) => (z < -0.1 && y > 1.63 ? clamp01((-0.1 - z) / 0.22) ** 1.5 : 0),
    bends: [5.2, 0.14, 0.0075, 0.11],
  },
  {
    bone: 'chest',
    gives: (x, y, z) =>
      z < -0.1 && z > -0.165 && y > 1.37 && y < 1.56 && Math.abs(x) < 0.12
        ? Math.sin(Math.PI * clamp01((y - 1.37) / 0.19))
        : 0,
    bends: [3.6, 0.3, 0.004, 0.024],
  },
  {
    bone: 'chest',
    gives: (_x, y, z) =>
      z < -0.165 && y < 1.62 ? clamp01((-0.165 - z) / 0.03) * clamp01((1.62 - y) / 0.3) : 0,
    bends: [3, 0.42, 0.0032, 0.022],
  },
];

interface Group {
  readonly bone: number;
  readonly corners: Uint32Array;
  readonly rest: Float32Array;
  readonly gives: Float32Array;
  readonly bends: Hangs['bends'];
  readonly first: number;
  readonly count: number;
  /** Its place in the world, how fast that moved, and the spring: offset and speed. */
  readonly was: THREE.Vector3;
  readonly moved: THREE.Vector3;
  readonly off: THREE.Vector3;
  readonly speed: THREE.Vector3;
}

const at = new THREE.Vector3();
const now = new THREE.Vector3();
const turn = new THREE.Matrix4();
/** A place that jumps farther than this in a frame was put there. */
const JUMPS = 1.2;

export class HeroTrail {
  readonly groups: readonly Group[];
  private fresh = true;

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    private readonly hero: HeroBones,
  ) {
    const place = geometry.getAttribute('position');
    const skin = geometry.getAttribute('skinIndex');
    const share = geometry.getAttribute('skinWeight');
    this.groups = HANGS.map(({ bone, gives, bends }) => {
      const corners: number[] = [];
      const much: number[] = [];
      const own = hero.i(bone);
      for (let i = 0; i < place.count; i++) {
        if (skin.getX(i) !== own || share.getX(i) < 0.99) continue;
        const g = gives(place.getX(i), place.getY(i), place.getZ(i));
        if (g <= 0) continue;
        corners.push(i);
        much.push(g);
      }
      const first = corners[0] ?? 0;
      return {
        bone: own,
        corners: Uint32Array.from(corners),
        rest: Float32Array.from(corners.flatMap((i) => [place.getX(i), place.getY(i), place.getZ(i)])),
        gives: Float32Array.from(much),
        bends,
        first,
        count: corners.length ? (corners.at(-1) as number) - first + 1 : 0,
        was: new THREE.Vector3(),
        moved: new THREE.Vector3(),
        off: new THREE.Vector3(),
        speed: new THREE.Vector3(),
      };
    });
  }

  /** After the bones are final. `ground`: where the figure stands in the world, since its bones may lag a frame behind. */
  update(dt: number, calm: boolean): void {
    if (dt <= 0) return;
    const { hero } = this;
    for (const g of this.groups) {
      const bone = hero.bones[g.bone] as THREE.Bone;
      bone.updateWorldMatrix(true, false);
      now.setFromMatrixPosition(bone.matrixWorld);
      const still = this.fresh || calm || now.distanceTo(g.was) > JUMPS;
      at.subVectors(now, g.was).divideScalar(dt);
      g.was.copy(now);
      if (still) {
        const lay = g.off.lengthSq() === 0;
        g.off.setScalar(0);
        g.speed.setScalar(0);
        g.moved.set(0, 0, 0);
        if (!lay) this.lay(g, bone);
        continue;
      }
      const [perSecond, damp, takes, most] = g.bends;
      // It stays behind when its bone is thrown.
      g.speed.addScaledVector(g.moved.sub(at), takes * TAU * perSecond * 0.5);
      g.moved.copy(at);
      const w = TAU * perSecond;
      const parts = Math.max(1, Math.ceil(dt * 120));
      const h = dt / parts;
      for (let n = 0; n < parts; n++) {
        g.speed.addScaledVector(g.off, -w * w * h).multiplyScalar(Math.exp(-2 * damp * w * h));
        g.off.addScaledVector(g.speed, h);
      }
      if (g.off.length() > most) g.off.setLength(most);
      this.lay(g, bone);
    }
    this.fresh = false;
  }

  /** The offset, told in the rest pose of the bone, on every corner of the group. */
  private lay(g: Group, bone: THREE.Bone): void {
    if (!g.count) return;
    const place = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    turn.multiplyMatrices(bone.matrixWorld, this.hero.skeleton.boneInverses[g.bone] as THREE.Matrix4);
    const e = turn.elements;
    const { x, y, z } = g.off;
    const el = (i: number) => e[i] as number;
    const scale = el(0) ** 2 + el(1) ** 2 + el(2) ** 2;
    const ox = (x * el(0) + y * el(1) + z * el(2)) / scale;
    const oy = (x * el(4) + y * el(5) + z * el(6)) / scale;
    const oz = (x * el(8) + y * el(9) + z * el(10)) / scale;
    const { corners, rest, gives } = g;
    for (let i = 0; i < corners.length; i++) {
      const k = gives[i] as number;
      place.setXYZ(
        corners[i] as number,
        (rest[i * 3] as number) + ox * k,
        (rest[i * 3 + 1] as number) + oy * k,
        (rest[i * 3 + 2] as number) + oz * k,
      );
    }
    place.addUpdateRange(g.first * 3, g.count * 3);
    place.needsUpdate = true;
  }
}
