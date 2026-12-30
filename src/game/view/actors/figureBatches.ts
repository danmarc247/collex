/**
 * Instanced drawing for the rigid parts of enemy figures (chassis plates, weapons, ornaments).
 *
 * Every figure keeps its own skeleton; its parts are matrices in shared drawings. The parts of a body
 * share one drawing (jointedBatch.ts), a weapon or an ornament has its own InstancedMesh. A crowd
 * therefore costs the same draw calls as one enemy. All batches exist from the start, so the loading
 * warm-up compiles them before the first enemy is seen.
 */
import * as THREE from 'three/webgpu';
import { showContour } from '../ink/edges';
import { plateShows } from './cloak';
import type { Finish } from './finish';
import { type Joint, JointedBatch } from './jointedBatch';
import type { FigureSkin } from './skin/maps';

/** Cached resolution attached to a `FigurePart` to eliminate per-frame Map/Set string lookups. */
interface ResolvedPart {
  readonly batches: FigureBatches;
  readonly gen: number;
  readonly key: string;
  readonly body: JointedBatch | null;
  readonly slotFirst: number;
  readonly slotCopies: number;
  readonly isLamp: boolean;
}

/** One rigid part of a figure: follows `node`, offset by `local`. */
export interface FigurePart {
  readonly key: string;
  readonly node: THREE.Object3D;
  readonly local: THREE.Matrix4 | null;
  readonly color: THREE.Color | null;
  /** Internal batch lookup cache populated lazily by `FigureBatches.pushFigure`. */
  _resolved?: ResolvedPart;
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
  /** Textures of its own, for a body that has them. */
  readonly skin?: FigureSkin | null;
}

interface MeshEntry {
  readonly mesh: THREE.InstancedMesh;
  readonly casts: boolean;
  shadowCount: number;
  totalCount: number;
  /** The shadow pass has drawn it once, so its shader for that is there. */
  hasCast: boolean;
}

const _m = new THREE.Matrix4();

export class FigureBatches {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, MeshEntry>();
  private readonly bodies = new Map<string, JointedBatch>();
  private readonly bodyOf = new Map<string, JointedBatch>();
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly lamps = new Set<string>();
  private generation = 0;

  constructor() {
    this.group.name = 'figure_batches';
  }

  add(spec: FigureBatchSpec): void {
    const mesh = new THREE.InstancedMesh(spec.geometry, spec.material, spec.capacity);
    mesh.name = `figures_${spec.key}`;
    if (spec.tinted) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spec.capacity * 3), 3);
    }
    // Instances are culled one by one by the caller.
    mesh.frustumCulled = false;
    const casts = spec.castShadow ?? false;
    mesh.castShadow = casts;
    mesh.count = 0;
    mesh.visible = false;
    const entry: MeshEntry = { mesh, casts, shadowCount: 0, totalCount: 0, hasCast: false };
    if (casts) {
      // Crowd figures arrive nearest first; cap weapon/support shadows to the eligible prefix.
      mesh.onBeforeShadow = () => {
        mesh.count = entry.shadowCount;
        showContour(spec.geometry, false);
      };
      mesh.onAfterShadow = () => {
        entry.hasCast = true;
        mesh.count = entry.totalCount;
        showContour(spec.geometry, true);
      };
    }
    this.meshes.set(spec.key, entry);
    this.shapes.set(spec.key, spec.geometry);
    if (spec.lamp) this.lamps.add(spec.key);
    this.generation++;
    this.group.add(mesh);
  }

  /** Adds the body of a kind of figure. Its parts only come through `pushFigure`. */
  addFigure(spec: FigureSpec): void {
    const body = new JointedBatch(spec.key, spec.joints, spec.finishes, spec.figures, spec.skin);
    this.bodies.set(spec.key, body);
    for (const j of spec.joints) {
      this.bodyOf.set(j.key, body);
      this.shapes.set(j.key, j.geometry);
      if (j.finish === 'optic') this.lamps.add(j.key);
    }
    this.generation++;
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
    this.generation++;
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
    const entry = this.meshes.get(key);
    if (!entry) return;
    this.meshes.delete(key);
    this.shapes.delete(key);
    this.generation++;
    entry.mesh.removeFromParent();
    entry.mesh.dispose();
  }

  begin(): void {
    for (const e of this.meshes.values()) {
      e.mesh.count = 0;
      e.shadowCount = 0;
      e.totalCount = 0;
    }
    for (const b of this.bodies.values()) b.begin();
  }

  /** Draws `part` this frame. The node's world matrix must be current. Past capacity it is left out. */
  push(part: FigurePart, casts = true): void {
    const entry = this.meshes.get(part.key);
    if (!entry) return;
    const mesh = entry.mesh;
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const i = mesh.count++;
    if (casts) entry.shadowCount = i + 1;
    if (part.local) mesh.setMatrixAt(i, _m.multiplyMatrices(part.node.matrixWorld, part.local));
    else mesh.setMatrixAt(i, part.node.matrixWorld);
    if (part.color && mesh.instanceColor) mesh.setColorAt(i, part.color);
  }

  /**
   * Draws the parts of a figure of which `hidden` (0 to 1) is gone. `lit` (0 to 1): light of a hit,
   * `ailments`: sum of the active flags, `lag`: of its hanging parts (secondary/lag.ts).
   */
  pushFigure(
    parts: readonly FigurePart[],
    hidden: number,
    seed: number,
    lit = 0,
    ailments = 0,
    casts = true,
    lag: Float32Array | null = null,
    detailProgress = 0,
  ): void {
    let open: JointedBatch | null = null;
    const gen = this.generation;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] as FigurePart;
      let resolved = part._resolved;
      if (!resolved || resolved.batches !== this || resolved.gen !== gen || resolved.key !== part.key) {
        const body = this.bodyOf.get(part.key) ?? null;
        const slot = body?.slotOf(part.key);
        resolved = {
          batches: this,
          gen,
          key: part.key,
          body,
          slotFirst: slot?.first ?? -1,
          slotCopies: slot?.copies ?? 0,
          isLamp: this.lamps.has(part.key),
        };
        part._resolved = resolved;
      }
      if (!plateShows(i, hidden, seed) && !resolved.isLamp) continue;
      const body = resolved.body;
      if (!body) {
        this.push(part, casts);
        continue;
      }
      if (body !== open && !body.open(lit, ailments, casts, lag, detailProgress)) return;
      open = body;
      const world = part.node.matrixWorld;
      if (resolved.slotFirst >= 0) {
        body.placeSlot(
          resolved.slotFirst,
          resolved.slotCopies,
          part.local ? _m.multiplyMatrices(world, part.local) : world,
          part.color,
        );
      } else {
        body.place(part.key, part.local ? _m.multiplyMatrices(world, part.local) : world, part.color);
      }
    }
  }

  end(): void {
    for (const entry of this.meshes.values()) {
      const m = entry.mesh;
      entry.totalCount = m.count;
      m.visible = m.count > 0;
      m.castShadow = entry.casts && (m.count === 0 || entry.shadowCount > 0 || !entry.hasCast);
      if (m.count === 0) continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, m.count * 16);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges();
        m.instanceColor.addUpdateRange(0, m.count * 3);
        m.instanceColor.needsUpdate = true;
      }
    }
    let all = 0;
    for (const b of this.bodies.values()) all += b.count;
    for (const b of this.bodies.values()) b.end(all);
  }

  dispose(): void {
    for (const e of this.meshes.values()) e.mesh.dispose();
    for (const b of this.bodies.values()) b.dispose();
    this.meshes.clear();
    this.bodies.clear();
    this.bodyOf.clear();
    this.shapes.clear();
    this.generation++;
    this.group.removeFromParent();
  }
}
