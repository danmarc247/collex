/**
 * Samples the surface of our own figure for a recording: places, normals and how light each place is. The figure
 * is taken as it was modelled, its arms are lowered and its head tilts back, as somebody stands who laughs.
 */
import * as THREE from 'three/webgpu';
import { createRng } from '../../../sim/core';

export interface FigureSamples {
  readonly count: number;
  /** Metres, the feet at 0, the front along +z. */
  readonly home: Float32Array;
  readonly normal: Float32Array;
  /** How much light a place gives back, 0 to 1. */
  readonly light: Float32Array;
  readonly height: number;
}

/** Radians. */
const POSE = { arm: 1.33, elbow: 0.22, head: -0.2 } as const;
/** The light of the recording comes from above, from the left and from the front. */
const LIGHT = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();
/** Rec. 709. */
const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

type Skinned = Pick<THREE.SkinnedMesh, 'geometry' | 'skeleton'>;

const turnAbout = (at: THREE.Vector3, axis: THREE.Vector3, angle: number): THREE.Matrix4 =>
  new THREE.Matrix4()
    .makeTranslation(at)
    .multiply(new THREE.Matrix4().makeRotationAxis(axis, angle))
    .multiply(new THREE.Matrix4().makeTranslation(at.clone().negate()));

const strip = (name: string): string => name.replace(/^k04_/, '');

/** One movement per bone, from the pose of the model to the pose of the recording. */
function poseOf({ skeleton }: Skinned): THREE.Matrix4[] {
  const at = (name: string): THREE.Vector3 => {
    const i = skeleton.bones.findIndex((b) => strip(b.name) === name);
    const inverse = skeleton.boneInverses[i];
    if (!inverse) throw Error(`recording: no bone ${name}`);
    return new THREE.Vector3().setFromMatrixPosition(inverse.clone().invert());
  };
  const down = (side: 'l' | 'r') =>
    turnAbout(at(`upperarm${side}`), new THREE.Vector3(0, 0, 1), side === 'l' ? -POSE.arm : POSE.arm);
  const bend = (side: 'l' | 'r') =>
    down(side).multiply(
      turnAbout(at(`lowerarm${side}`), new THREE.Vector3(0, 1, 0), side === 'l' ? -POSE.elbow : POSE.elbow),
    );
  const upper = { l: down('l'), r: down('r') };
  const lower = { l: bend('l'), r: bend('r') };
  const head = turnAbout(at('head'), new THREE.Vector3(1, 0, 0), POSE.head);
  const still = new THREE.Matrix4();
  return skeleton.bones.map(({ name }) => {
    const clean = strip(name);
    const side = clean.endsWith('l') ? 'l' : 'r';
    if (/^upperarm/.test(clean)) return upper[side];
    if (/^(lowerarm|wrist|hand)/.test(clean)) return lower[side];
    return clean === 'head' ? head : still;
  });
}

/** `count` places, spread evenly over the surface. The same seed gives the same places. */
export function sampleFigure(figure: Skinned, count: number, seed: number): FigureSamples {
  const { geometry } = figure;
  const position = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const colour = geometry.getAttribute('color');
  const surface = geometry.getAttribute('pbr');
  const bones = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  const pose = poseOf(figure);

  // Every corner in the pose of the recording.
  const n = position.count;
  const posed = new Float32Array(n * 3);
  const turned = new Float32Array(n * 3);
  const [p, q, sum, dir] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < n; i++) {
    sum.set(0, 0, 0);
    dir.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = weights.getComponent(i, k);
      const m = pose[bones.getComponent(i, k)];
      if (!w || !m) continue;
      sum.addScaledVector(p.fromBufferAttribute(position, i).applyMatrix4(m), w);
      dir.addScaledVector(q.fromBufferAttribute(normals, i).transformDirection(m), w);
    }
    sum.toArray(posed, i * 3);
    dir.normalize().toArray(turned, i * 3);
    low = Math.min(low, sum.y);
    high = Math.max(high, sum.y);
  }

  // Large triangles get more places: a running total of the areas, searched by halves.
  const index = geometry.index;
  const corners = index ? index.count : n;
  const corner = (i: number): number => (index ? index.getX(i) : i);
  const total = new Float64Array(corners / 3);
  let area = 0;
  for (let t = 0; t < total.length; t++) {
    const [a, b, c] = [corner(t * 3), corner(t * 3 + 1), corner(t * 3 + 2)];
    p.fromArray(posed, b * 3).sub(sum.fromArray(posed, a * 3));
    q.fromArray(posed, c * 3).sub(sum);
    area += p.cross(q).length() / 2;
    total[t] = area;
  }

  const rng = createRng(seed);
  const home = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const light = new Float32Array(count);
  for (let s = 0; s < count; s++) {
    // One place per equal share of the surface, so that no part stays bare by chance.
    const wanted = ((s + rng.next()) / count) * area;
    let from = 0;
    let to = total.length - 1;
    while (from < to) {
      const middle = (from + to) >> 1;
      if ((total[middle] as number) < wanted) from = middle + 1;
      else to = middle;
    }
    let u = rng.next();
    let v = rng.next();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const share = [1 - u - v, u, v];
    let value = 0;
    let shine = 0;
    sum.set(0, 0, 0);
    dir.set(0, 0, 0);
    share.forEach((w, k) => {
      const i = corner(from * 3 + k);
      sum.addScaledVector(p.fromArray(posed, i * 3), w);
      dir.addScaledVector(q.fromArray(turned, i * 3), w);
      value += w * luminance(colour.getX(i), colour.getY(i), colour.getZ(i));
      shine += w * surface.getW(i);
    });
    dir.normalize();
    const heightAt = sum.y - low;
    home.set([sum.x, heightAt, sum.z], s * 3);
    dir.toArray(normal, s * 3);
    const shape = 0.18 + 0.82 * Math.max(0, dir.dot(LIGHT));
    const rim = (1 - Math.abs(dir.z)) ** 1.6;
    const isVisor = heightAt > 1.44 && dir.z > 0.28 && value < 0.06 && shine < 0.05;
    // Keep the black bubble visor hollow, and catch grazing contours so the dark suit reads like an X-rayed print.
    light[s] = isVisor
      ? 0.03
      : Math.min(
          1,
          (0.08 + 0.72 * Math.sqrt(Math.max(0, value))) * shape + rim * 0.42 + Math.min(1, shine) * 0.55,
        );
  }
  return { count, home, normal, light, height: high - low };
}
