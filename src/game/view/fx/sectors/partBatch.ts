/**
 * One draw call for many different small models. All parts of a batch share one geometry; every
 * instance names the part it shows and the vertex shader folds the others away.
 *
 * Attributes per instance: `iColor` (rgb, opacity) and `iPart` (part, glow, core, seed).
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, attribute, float, positionLocal, step, varying } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';

export interface PartPlacement {
  x: number;
  y: number;
  z: number;
  /** Turn about the vertical axis; 0 looks along +z, as `Facing`. */
  yaw?: number;
  /** Tilt of the part's +z axis; positive looks down. */
  pitch?: number;
  scale?: number | readonly [number, number, number];
  color?: number;
  /** Brightness of the lit areas. */
  glow?: number;
  alpha?: number;
  /** Colour in the middle of an energy part: 1 white, -1 black, 0 its own colour. */
  core?: number;
}

/** Per-instance values for the materials, as varyings. */
export interface PartNodes {
  readonly color: Node<'vec3'>;
  readonly alpha: Node<'float'>;
  readonly glow: Node<'float'>;
  readonly core: Node<'float'>;
}

export function partNodes(): PartNodes {
  const color = varying(attribute('iColor', 'vec4')) as unknown as Node<'vec4'>;
  const part = varying(attribute('iPart', 'vec4')) as unknown as Node<'vec4'>;
  return {
    color: color.xyz as unknown as Node<'vec3'>,
    alpha: color.w as unknown as Node<'float'>,
    glow: part.y as unknown as Node<'float'>,
    core: part.z as unknown as Node<'float'>,
  };
}

/** Folds every part but the instance's own into one point. For `material.positionNode`. */
export function ownPartPosition(): Node<'vec3'> {
  const own = step(abs(attribute('aPart', 'float').sub(attribute('iPart', 'vec4').x)), float(0.5));
  return positionLocal.mul(own) as unknown as Node<'vec3'>;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class PartBatch<P extends string> {
  readonly mesh: THREE.InstancedMesh;
  readonly capacity: number;
  private readonly ids = new Map<P, number>();
  private readonly shown: Record<string, number> = {};
  private readonly iColor: THREE.InstancedBufferAttribute;
  private readonly iPart: THREE.InstancedBufferAttribute;
  readonly parts: readonly P[];
  private readonly uploads: readonly THREE.InstancedBufferAttribute[];
  private count = 0;
  private readonly ranges: { key: P; start: number; end: number; active: boolean }[] = [];
  private readonly indices: THREE.BufferAttribute;

  /** Takes the part geometries over. All must have the same attributes and no index. */
  constructor(
    name: string,
    parts: Readonly<Record<P, THREE.BufferGeometry>>,
    material: THREE.Material,
    capacity: number,
    renderOrder = 0,
  ) {
    const list: THREE.BufferGeometry[] = [];
    let vertices = 0;
    for (const [key, geo] of Object.entries(parts) as [P, THREE.BufferGeometry][]) {
      const id = list.length;
      const n = geo.getAttribute('position').count;
      geo.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1));
      this.ids.set(key, id);
      this.ranges.push({ key, start: vertices, end: vertices + n, active: true });
      vertices += n;
      list.push(geo);
    }
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (!merged) throw new Error(`${name}: parts do not fit together`);
    // Keep the vertex data static. Only rebuild the index when a shape enters or leaves the batch.
    const indices = vertices > 65535 ? new Uint32Array(vertices) : new Uint16Array(vertices);
    for (let i = 0; i < vertices; i++) indices[i] = i;
    this.indices = new THREE.BufferAttribute(indices, 1).setUsage(THREE.DynamicDrawUsage);
    merged.setIndex(this.indices);
    this.capacity = capacity;
    this.iColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.iPart = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    for (const a of [this.iColor, this.iPart]) a.setUsage(THREE.DynamicDrawUsage);
    merged.setAttribute('iColor', this.iColor);
    merged.setAttribute('iPart', this.iPart);
    this.mesh = new THREE.InstancedMesh(merged, material, capacity);
    this.parts = [...this.ids.keys()];
    this.uploads = [this.mesh.instanceMatrix, this.iColor, this.iPart];
    this.mesh.name = name;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  has(part: P): boolean {
    return this.ids.has(part);
  }

  begin(): void {
    this.count = 0;
    for (const key of this.parts) this.shown[key] = 0;
  }

  /** Shows one part in this frame. Past the capacity it is left out. */
  put(part: P, o: PartPlacement): void {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    this.shown[part] = (this.shown[part] ?? 0) + 1;
    const s = o.scale ?? 1;
    if (typeof s === 'number') _s.setScalar(s);
    else _s.set(s[0], s[1], s[2]);
    _q.setFromEuler(_e.set(o.pitch ?? 0, o.yaw ?? 0, 0));
    this.mesh.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q, _s));
    _c.setHex(o.color ?? 0xffffff);
    this.iColor.setXYZW(i, _c.r, _c.g, _c.b, o.alpha ?? 1);
    this.iPart.setXYZW(i, this.ids.get(part) ?? 0, o.glow ?? 0, o.core ?? 0, 0);
  }

  /** How many instances of `part` the current frame shows. */
  countOf(part: P): number {
    return this.shown[part] ?? 0;
  }

  end(): void {
    const n = this.count;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    let changed = false;
    for (const range of this.ranges) {
      const active = this.countOf(range.key) > 0;
      if (active !== range.active) {
        range.active = active;
        changed = true;
      }
    }
    if (changed) {
      let written = 0;
      for (const range of this.ranges) {
        if (!range.active) continue;
        for (let i = range.start; i < range.end; i++) this.indices.array[written++] = i;
      }
      this.indices.needsUpdate = true;
      this.mesh.geometry.setDrawRange(0, written);
    }
    for (const a of this.uploads) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }

  /** Frees the geometry; the material belongs to the caller. */
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
