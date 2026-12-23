/** Verlet constraints for the hero's two coat tails. Both chains use the same leg pose. */
import * as THREE from 'three/webgpu';
import { HERO_COAT } from './tuning';

/** Bones per coat-tail chain. */
export const COAT_SEGS = HERO_COAT.joints.length;

/**
 * A point on a coat-tail panel in bind space: `u` across the panel (0 at the back seam, 1 at the
 * side), `v` down its length (0 at the waist, 1 at the hem). The panel wraps an ellipse around the
 * body that flares wider and further back toward the hem; the rope runs down its middle (u 0.5).
 */
export function coatPoint(side: 'l' | 'r', u: number, v: number, out: THREE.Vector3): THREE.Vector3 {
  const C = HERO_COAT;
  const x = side === 'l' ? 1 : -1;
  const th = C.arc[0] + (C.arc[1] - C.arc[0]) * u;
  const rx = C.radius[0] + C.flare[0] * v;
  const rz = C.radius[1] + C.flare[1] * v;
  return out.set(x * rx * Math.sin(th), C.top - C.length * v, -rz * Math.cos(th) - C.back * v * v);
}

export function coatJoints(side: 'l' | 'r') {
  return Array.from({ length: COAT_SEGS + 1 }, (_, k) =>
    coatPoint(side, 0.5, k / COAT_SEGS, new THREE.Vector3()),
  );
}

export interface Rope {
  /** Bind-space points 0..COAT_SEGS (the chain's joints and its tip). */
  bind: THREE.Vector3[];
  targets: THREE.Vector3[];
  /** Simulated world-space points and their previous positions. */
  pts: THREE.Vector3[];
  prev: THREE.Vector3[];
  len: number[];
  first: number;
  ok: boolean;
}

export function createLegCapsule(a: number, b: number, r: number) {
  return { a, b, r, start: new THREE.Vector3(), segment: new THREE.Vector3(), lengthSq: 0 };
}
export type LegCapsule = ReturnType<typeof createLegCapsule>;

export function updateLegCapsules(
  legs: readonly LegCapsule[],
  pose: readonly THREE.Matrix4[],
  world: THREE.Matrix4,
): void {
  for (const cap of legs) {
    cap.start.setFromMatrixPosition(pose[cap.a] as THREE.Matrix4).applyMatrix4(world);
    cap.segment
      .setFromMatrixPosition(pose[cap.b] as THREE.Matrix4)
      .applyMatrix4(world)
      .sub(cap.start);
    cap.lengthSq = Math.max(1e-9, cap.segment.lengthSq());
  }
}

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

export function advanceCoat(
  rope: Rope,
  legs: readonly LegCapsule[],
  toWorld: THREE.Matrix4,
  step: number,
  floor: number,
): void {
  const C = HERO_COAT;
  const targets = rope.targets;
  for (let k = 0; k < targets.length; k++)
    (targets[k] as THREE.Vector3).copy(rope.bind[k] as THREE.Vector3).applyMatrix4(toWorld);
  const anchor = targets[0] as THREE.Vector3;
  if (!rope.ok || (rope.pts[0] as THREE.Vector3).distanceToSquared(anchor) > 1) {
    rope.pts.forEach((p, k) => {
      p.copy(targets[k] as THREE.Vector3);
      (rope.prev[k] as THREE.Vector3).copy(p);
    });
    rope.ok = true;
  }
  if (step > 0) {
    const keep = C.damping ** (step * 60);
    for (let k = 1; k <= rope.len.length; k++) {
      const p = rope.pts[k] as THREE.Vector3;
      const q = rope.prev[k] as THREE.Vector3;
      _v.subVectors(p, q).multiplyScalar(keep);
      q.copy(p);
      p.add(_v);
      p.y -= C.gravity * step * step;
      const stiff = 1 - (1 - (C.joints[k - 1] as (typeof C.joints)[number]).stiffness) ** (step * 60);
      p.lerp(targets[k] as THREE.Vector3, stiff);
    }
  }
  (rope.pts[0] as THREE.Vector3).copy(anchor);
  for (let it = 0; it < C.iterations; it++) {
    for (let k = 1; k <= rope.len.length; k++) {
      const p = rope.pts[k] as THREE.Vector3;
      const prev = rope.pts[k - 1] as THREE.Vector3;
      _v.subVectors(p, prev);
      p.copy(prev).addScaledVector(_v, (rope.len[k - 1] as number) / (_v.length() || 1e-6));
      for (const cap of legs) {
        const t = Math.min(1, Math.max(0, _v2.subVectors(p, cap.start).dot(cap.segment) / cap.lengthSq));
        _v3.copy(cap.start).addScaledVector(cap.segment, t);
        _v2.subVectors(p, _v3);
        const dist = _v2.length();
        if (dist < cap.r && dist > 1e-6) p.copy(_v3).addScaledVector(_v2, cap.r / dist);
      }
      if (p.y < floor) p.y = floor;
      // Tether: the cloth never strays further than this from where the hips would hold it.
      const tgt = targets[k] as THREE.Vector3;
      const lim = (C.joints[k - 1] as (typeof C.joints)[number]).tether;
      const off = _v.subVectors(p, tgt).length();
      if (off > lim) p.copy(tgt).addScaledVector(_v, lim / off);
    }
  }
}
