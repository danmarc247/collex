/**
 * Part kit: builds a prop, fixture or landmark from primitives into ONE merged geometry.
 *
 * Each part carries per-vertex attributes so one shared material can draw any kit object:
 *  - color (vec3, linear): base colour of the part.
 *  - aSurf (vec4): x emissive strength, y roughness, z metalness, w effect id (see FX).
 *  - aMat (float): detail texture id (see DETAIL), modulating the colour with a scanned set.
 *  - uv: box-projected local metres, so detail textures keep their real-world scale.
 * Convention: +y up, front faces +z, pivot at the ground centre.
 */

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

/** Animated effect ids read by the kit materials. */
export const FX = {
  NONE: 0,
  /** CRT screen: scanlines, rolling bar, flicker. */
  SCREEN: 1,
  /** Blinking indicator LED. */
  BLINK: 2,
  /** Exit lift ring: pulse, colour from the exit-open uniform. */
  EXIT_RING: 3,
  /** Rotating beacon sweep around the part's uv origin. */
  BEACON: 4,
  /** Flame tongues (noise flicker), for barrel fires. */
  FLAME: 5,
  /** Glow driven by the per-instance light level (fixtures). */
  LAMP: 6,
} as const;

/** Detail texture ids read by the kit materials. */
export const DETAIL = { NONE: 0, RUST: 1, PLYWOOD: 2, PLASTIC: 3 } as const;

export interface PartOptions {
  /** Emissive strength (colour is the part colour). */
  emissive?: number;
  roughness?: number;
  metalness?: number;
  fx?: number;
  detail?: number;
  /** Euler rotation in radians applied before translation. */
  rot?: [number, number, number];
}

const tmpColor = new THREE.Color();
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpMat = new THREE.Matrix4();
const tmpPos = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

export class PartKit {
  private readonly parts: THREE.BufferGeometry[] = [];

  /** Adds a primitive already sized and centred at its own origin. */
  add(geo: THREE.BufferGeometry, x: number, y: number, z: number, hex: number, o: PartOptions = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const r = o.rot ?? [0, 0, 0];
    tmpEuler.set(r[0], r[1], r[2]);
    tmpQuat.setFromEuler(tmpEuler);
    tmpPos.set(x, y, z);
    tmpMat.compose(tmpPos, tmpQuat, ONE);
    g.applyMatrix4(tmpMat);
    const n = g.getAttribute('position').count;
    tmpColor.setHex(hex);
    const col = new Float32Array(n * 3);
    const surf = new Float32Array(n * 4);
    const mat = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      col[i * 3] = tmpColor.r;
      col[i * 3 + 1] = tmpColor.g;
      col[i * 3 + 2] = tmpColor.b;
      surf[i * 4] = o.emissive ?? 0;
      surf[i * 4 + 1] = o.roughness ?? 0.75;
      surf[i * 4 + 2] = o.metalness ?? 0;
      surf[i * 4 + 3] = o.fx ?? FX.NONE;
      mat[i] = o.detail ?? DETAIL.NONE;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 1));
    g.deleteAttribute('uv');
    this.parts.push(g);
    return this;
  }

  /** Box with its base at y (pivot bottom centre). */
  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    o: PartOptions = {},
  ): this {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, hex, o);
  }

  /** Bevelled box (rounded edges, radius r) with its base at y: casings, counters, housings. */
  bevel(
    w: number,
    h: number,
    d: number,
    r: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    o: PartOptions = {},
  ): this {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, r), x, y + h / 2, z, hex, o);
  }

  /** Hanging cable between two points: a drooping tube (sag in metres) as a thin rubber pipe. */
  cable(
    a: [number, number, number],
    b: [number, number, number],
    sag: number,
    r = 0.015,
    hex = 0x0e0f11,
    o: PartOptions = {},
  ): this {
    const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), mid, new THREE.Vector3(...b));
    return this.add(new THREE.TubeGeometry(curve, 8, r, 4, false), 0, 0, 0, hex, { roughness: 0.5, ...o });
  }

  /** Upright cylinder with its base at y. */
  cyl(
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    o: PartOptions = {},
    seg = 12,
  ): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg), x, y + h / 2, z, hex, o);
  }

  /** Cylinder between two points (pipes, rods, legs). */
  rod(
    a: [number, number, number],
    b: [number, number, number],
    r: number,
    hex: number,
    o: PartOptions = {},
    seg = 8,
  ): this {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    geo.applyQuaternion(q);
    return this.add(geo, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, hex, {
      ...o,
      rot: o.rot ?? [0, 0, 0],
    });
  }

  /** Torus lying in the xz plane at height y (barrel ribs, rings). */
  ring(
    radius: number,
    tube: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    o: PartOptions = {},
    seg = 20,
  ): this {
    const geo = new THREE.TorusGeometry(radius, tube, 4, seg);
    geo.rotateX(Math.PI / 2);
    return this.add(geo, x, y, z, hex, o);
  }

  /** Flat quad facing +z, centred at (x, y, z). */
  panel(w: number, h: number, x: number, y: number, z: number, hex: number, o: PartOptions = {}): this {
    return this.add(new THREE.PlaneGeometry(w, h), x, y, z, hex, o);
  }

  /** Merges all parts and computes box-projected uvs in metres. Consumes the kit. */
  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error('part kit: nothing to merge');
    const pos = merged.getAttribute('position');
    const nrm = merged.getAttribute('normal');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nrm.getX(i));
      const ay = Math.abs(nrm.getY(i));
      const az = Math.abs(nrm.getZ(i));
      let u: number;
      let v: number;
      if (ay >= ax && ay >= az) {
        u = pos.getX(i);
        v = pos.getZ(i);
      } else if (ax >= az) {
        u = pos.getZ(i);
        v = pos.getY(i);
      } else {
        u = pos.getX(i);
        v = pos.getY(i);
      }
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    return merged;
  }
}
