/** The joints K-04 is drawn on and the pose of the character screen (heroPose.json, from scripts/blender/hero_rig.py). */
import * as THREE from 'three/webgpu';
import type { HeroBoneName } from './hero-rig';
import table from './heroPose.json';

/** What equipment needs to find its place: the number and the resting place of a joint. */
export interface HeroJoints {
  i(name: HeroBoneName): number;
  readonly bind: readonly THREE.Vector3[];
}

export const DRAWN_BONES = Object.keys(table) as HeroBoneName[];
const joints = Object.values(table);
const matrices = joints.map(({ pose }) => new THREE.Matrix4().fromArray(pose));

export const drawnJoints: HeroJoints = {
  i(name) {
    const at = DRAWN_BONES.indexOf(name);
    if (at < 0) throw new Error(`K-04 is drawn without the bone ${name}`);
    return at;
  },
  bind: joints.map(({ at }) => new THREE.Vector3().fromArray(at)),
};

/** Where a joint is in the standing pose. */
export function standingAt(name: HeroBoneName): THREE.Vector3 {
  const i = drawnJoints.i(name);
  return (drawnJoints.bind[i] as THREE.Vector3).clone().applyMatrix4(matrices[i] as THREE.Matrix4);
}

/** How far each bone rises with a breath. */
const BREATH: Partial<Record<HeroBoneName, number>> = { root: 0, hips: 0, spine: 0.45 };
const lift = DRAWN_BONES.map(
  (name) => BREATH[name] ?? (/^(upperleg|lowerleg|foot|toes|coat)/.test(name) ? 0 : 1),
);

/**
 * Moves a geometry whose `skinIndex` counts like `DRAWN_BONES` into the standing pose, for good: no skeleton is
 * needed afterwards. `lift` says how much of a breath each corner takes.
 */
export function stand(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.getAttribute('skinIndex');
  const weight = geometry.getAttribute('skinWeight');
  const breath = new Float32Array(position.count);
  const [p, n, at, way, one] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    at.set(0, 0, 0);
    way.set(0, 0, 0);
    let rise = 0;
    for (let k = 0; k < 4; k++) {
      const share = weight.getComponent(i, k);
      if (!share) continue;
      const bone = index.getComponent(i, k);
      const m = matrices[bone] as THREE.Matrix4;
      at.addScaledVector(one.copy(p).applyMatrix4(m), share);
      way.addScaledVector(one.copy(n).transformDirection(m), share);
      rise += share * (lift[bone] as number);
    }
    position.setXYZ(i, at.x, at.y, at.z);
    way.normalize();
    normal.setXYZ(i, way.x, way.y, way.z);
    breath[i] = rise;
  }
  geometry.setAttribute('lift', new THREE.BufferAttribute(breath, 1));
  geometry.deleteAttribute('skinIndex');
  geometry.deleteAttribute('skinWeight');
  geometry.computeBoundingSphere();
  return geometry;
}
