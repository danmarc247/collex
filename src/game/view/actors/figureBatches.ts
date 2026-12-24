/**
 * Instanced drawing for the rigid parts of enemy figures (chassis plates, weapons, ornaments).
 *
 * Every figure keeps its own skeleton; its parts are matrices in shared drawings. The parts of a body
 * share one drawing (jointedBatch.ts), a weapon or an ornament has its own InstancedMesh. A crowd
 * therefore costs the same draw calls as one enemy. All batches exist from the start, so the loading
 * warm-up compiles them before the first enemy is seen.
 */
import * as THREE from 'three/webgpu';
import { plateShows } from './cloak';
import type { Finish } from './finish';
import { type Joint, JointedBatch } from './jointedBatch';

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

/** The body of a kind of figure, drawn in one go. */
export interface FigureSpec {
  readonly key: string;
  readonly joints: readonly Joint[];
  readonly finishes: Readonly<Record<Finish, THREE.MeshStandardNodeMaterial>>;
  /** How many figures it can draw. */
  readonly figures: number;
}

const _m = new THREE.Matrix4();

export class FigureBatches {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly bodies = new Map<string, JointedBatch>();
  private readonly bodyOf = new Map<string, JointedBatch>();
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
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
    this.shapes.set(spec.key, spec.geometry);
    if (spec.lamp) this.lamps.add(spec.key);
    this.group.add(mesh);
  }

  /** Adds the body of a kind of figure. Its parts only come through `pushFigure`. */
  addFigure(spec: FigureSpec): void {
    const body = new JointedBatch(spec.key, spec.joints, spec.finishes, spec.figures);
    this.bodies.set(spec.key, body);
    for (const j of spec.joints) {
      this.bodyOf.set(j.key, body);
      this.shapes.set(j.key, j.geometry);
      if (j.finish === 'optic') this.lamps.add(j.key);
    }
    this.group.add(body.mesh);
  }

  removeFigure(key: string): void {
    const body = this.bodies.get(key);
    if (!body) return;
    this.bodies.delete(key);
    for (const [part, of] of this.bodyOf) {
      if (of !== body) continue;
      this.bodyOf.delete(part);
      this.lamps.delete(part);
      this.shapes.delete(part);
    }
    body.dispose();
  }

  /** The geometry of the part `key`, however it is drawn. */
  shape(key: string): THREE.BufferGeometry | undefined {
    return this.shapes.get(key);
  }

  /** The body `key`, for tests and debugging. */
  figure(key: string): JointedBatch | undefined {
    return this.bodies.get(key);
  }

  remove(key: string): void {
    const mesh = this.meshes.get(key);
    if (!mesh) return;
    this.meshes.delete(key);
    this.shapes.delete(key);
    mesh.removeFromParent();
    mesh.dispose();
  }

  begin(): void {
    for (const m of this.meshes.values()) m.count = 0;
    for (const b of this.bodies.values()) b.begin();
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

  /**
   * Draws the parts of a figure of which `hidden` (0 to 1) is gone. `lit` (0 to 1): light of a hit,
   * `ailments`: sum of the active flags.
   */
  pushFigure(
    parts: readonly FigurePart[],
    hidden: number,
    seed: number,
    lit = 0,
    ailments = 0,
    casts = true,
  ): void {
    let open: JointedBatch | null = null;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] as FigurePart;
      if (!plateShows(i, hidden, seed) && !this.lamps.has(part.key)) continue;
      const body = this.bodyOf.get(part.key);
      if (!body) {
        this.push(part);
        continue;
      }
      if (body !== open && !body.open(lit, ailments, casts)) return;
      open = body;
      const world = part.node.matrixWorld;
      body.place(part.key, part.local ? _m.multiplyMatrices(world, part.local) : world, part.color);
    }
  }

  end(): void {
    for (const m of this.meshes.values()) {
      m.visible = m.count > 0;
      if (m.count === 0) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const b of this.bodies.values()) b.end();
  }

  dispose(): void {
    for (const m of this.meshes.values()) m.dispose();
    for (const b of this.bodies.values()) b.dispose();
    this.meshes.clear();
    this.bodies.clear();
    this.bodyOf.clear();
    this.shapes.clear();
    this.group.removeFromParent();
  }
}
