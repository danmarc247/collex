/**
 * Instanced drawing for the rigid parts of enemy figures (chassis plates, weapons, ornaments).
 *
 * Every figure keeps its own skeleton; its parts are matrices in shared InstancedMeshes, one per
 * geometry. A crowd therefore costs the same draw calls as one enemy. All batches exist from the
 * start, so the loading warm-up compiles them before the first enemy is seen.
 */
import * as THREE from 'three/webgpu';
import { plateShows } from './cloak';

/** One rigid part of a figure: follows `node`, offset by `local`. */
export interface FigurePart {
  readonly key: string;
  readonly node: THREE.Object3D;
  readonly local: THREE.Matrix4 | null;
  readonly color: THREE.Color | null;
}

export interface FigureBatchSpec {
  readonly key: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly capacity: number;
  /** Takes a colour per instance. */
  readonly tinted?: boolean;
  readonly castShadow?: boolean;
  /** Stays visible on a cloaked figure. */
  readonly lamp?: boolean;
}

const _m = new THREE.Matrix4();

export class FigureBatches {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly lamps = new Set<string>();

  constructor() {
    this.group.name = 'figure_batches';
  }

  add(spec: FigureBatchSpec): void {
    const mesh = new THREE.InstancedMesh(spec.geometry, spec.material, spec.capacity);
    mesh.name = `figures_${spec.key}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (spec.tinted) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spec.capacity * 3), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    // Instances are culled one by one by the caller.
    mesh.frustumCulled = false;
    mesh.castShadow = spec.castShadow ?? false;
    mesh.count = 0;
    mesh.visible = false;
    this.meshes.set(spec.key, mesh);
    if (spec.lamp) this.lamps.add(spec.key);
    this.group.add(mesh);
  }

  remove(key: string): void {
    const mesh = this.meshes.get(key);
    if (!mesh) return;
    this.meshes.delete(key);
    mesh.removeFromParent();
    mesh.dispose();
  }

  begin(): void {
    for (const m of this.meshes.values()) m.count = 0;
  }

  /** Draws `part` this frame. The node's world matrix must be current. Past capacity it is left out. */
  push(part: FigurePart): void {
    const mesh = this.meshes.get(part.key);
    if (!mesh || mesh.count >= mesh.instanceMatrix.count) return;
    const i = mesh.count++;
    if (part.local) mesh.setMatrixAt(i, _m.multiplyMatrices(part.node.matrixWorld, part.local));
    else mesh.setMatrixAt(i, part.node.matrixWorld);
    if (part.color && mesh.instanceColor) mesh.setColorAt(i, part.color);
  }

  /** Draws the parts of a figure of which `hidden` (0 to 1) is gone. */
  pushFigure(parts: readonly FigurePart[], hidden: number, seed: number): void {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] as FigurePart;
      if (this.shows(part.key, i, hidden, seed)) this.push(part);
    }
  }

  /** Whether the part at `index` of a figure is still drawn when `hidden` (0 to 1) of it is gone. */
  shows(key: string, index: number, hidden: number, seed: number): boolean {
    return plateShows(index, hidden, seed) || this.lamps.has(key);
  }

  end(): void {
    for (const m of this.meshes.values()) {
      m.visible = m.count > 0;
      if (m.count === 0) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const m of this.meshes.values()) m.dispose();
    this.meshes.clear();
    this.group.removeFromParent();
  }
}
