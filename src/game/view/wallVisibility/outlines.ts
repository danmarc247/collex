/**
 * `?walls=outline`: the player, enemies within SEEN metres that are awake, and attack markers show
 * through the walls that cover them. At most three draw calls (player, all enemies, all markers),
 * plus one per covered boss with a shared skin; none for what is not covered.
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import { Enemy, Position } from '../../../sim/traits';
import type { FigurePart } from '../actors/figureBatches';
import { eid, storeOf } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import { wallHeight } from '../level/walls/wallGeometry';
import { BEHIND_TINT, createFigureBehind, createMarkerBehind, DRAW_ORDER } from './behindMaterials';
import { BodyBlobs } from './bodyBlobs';
import { wallVisibility } from './mode';
import { isBehindWall } from './sight';

/** Enemies farther away than this stay hidden, in metres. */
export const SEEN = 18;
const DRONE = { height: 1.65, scale: 1.3 } as const;

/** The part of an actor that the outlines read. */
export interface OutlineActor {
  readonly ent: number;
  readonly type: string;
  readonly corpse: boolean;
  readonly onScreen: boolean;
  readonly dist2: number;
  readonly x: number;
  readonly z: number;
  readonly rig: { readonly mesh: THREE.Object3D };
  readonly heroVisual?: { readonly mesh: THREE.SkinnedMesh } | null;
  readonly sciFiChassis?: { readonly parts: readonly FigurePart[] } | null;
  readonly bossVisual?: {
    readonly meshes: readonly THREE.Mesh[];
    readonly outline: THREE.BufferGeometry | null;
  } | null;
}

export interface OutlineSources {
  /** Group of the figure batches, one InstancedMesh `figures_<key>` for each kind of part. */
  readonly batches: THREE.Object3D;
  readonly droneGeometry: THREE.BufferGeometry;
  readonly markers: { readonly mesh: THREE.InstancedMesh; readonly isAttack: THREE.Node<'float'> };
}

/** An enemy the player may know about: awake, near, and no part of it faded by a cloak (0 none .. 1 gone). */
export function mayShow(awake: boolean, dist2: number, faded = 0): boolean {
  return awake && faded <= 0 && dist2 <= SEEN * SEEN;
}

class WallOutlines {
  private readonly tints = {
    player: [
      createFigureBehind(BEHIND_TINT.dark.player, false),
      createFigureBehind(BEHIND_TINT.white.player, true),
    ],
    enemy: [
      createFigureBehind(BEHIND_TINT.dark.enemy, false),
      createFigureBehind(BEHIND_TINT.white.enemy, true),
    ],
  } as const;
  private readonly enemies = new BodyBlobs(this.tints.enemy[0]);
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly copies = new Map<THREE.Mesh, THREE.Mesh>();
  private readonly marker: THREE.InstancedMesh;
  private readonly droneNode = new THREE.Object3D();
  private level: Level | null = null;
  private wallTop = 0;
  private white = 0;

  constructor(
    parent: THREE.Object3D,
    private readonly from: OutlineSources,
  ) {
    const { mesh, isAttack } = from.markers;
    this.marker = new THREE.InstancedMesh(
      mesh.geometry,
      createMarkerBehind(mesh.material as THREE.NodeMaterial, isAttack),
      mesh.instanceMatrix.count,
    );
    this.marker.instanceMatrix = mesh.instanceMatrix;
    this.marker.name = 'markers_behind_wall';
    this.marker.frustumCulled = false;
    this.marker.renderOrder = DRAW_ORDER.behind;
    this.marker.count = 0;
    parent.add(this.enemies.mesh, this.marker);
  }

  update(
    sim: Sim,
    actors: readonly OutlineActor[],
    eye: THREE.Vector3,
    focus: { readonly x: number; readonly z: number },
  ): void {
    if (sim.level !== this.level) this.enter(sim.level);
    this.enemies.begin();
    for (const m of this.copies.values()) m.visible = false;
    const en = storeOf(sim.world, Enemy);
    for (const a of actors) {
      const player = a.type === 'player';
      if (!player && (a.type !== 'enemy' || a.corpse || !a.onScreen)) continue;
      if (!player && !mayShow(!!en.awake[eid(a.ent)], a.dist2, a.rig.mesh.userData.dissolve)) continue;
      const covered = this.covered(eye, a.x, a.z);
      // Attach the skinned silhouette before level warm-up, even when spawn is unobstructed.
      if (a.heroVisual) this.copy(a.heroVisual.mesh, this.tints.player, covered);
      if (!covered) continue;
      const tint = player ? this.tints.player : this.tints.enemy;
      if (a.bossVisual) {
        const { meshes, outline } = a.bossVisual;
        const first = meshes[0];
        if (first && outline) this.copy(first, tint, true, outline);
        else for (const m of meshes) this.copy(m, tint);
      }
      if (a.sciFiChassis) for (const p of a.sciFiChassis.parts) this.pushPart(p);
    }
    this.pushDrones(sim, eye, focus);
    this.enemies.end();
    const { mesh } = this.from.markers;
    this.marker.count = mesh.count;
    this.marker.visible = mesh.visible && mesh.count > 0;
  }

  private enter(level: Level): void {
    this.level = level;
    const tileset = resolveTileset(level);
    this.wallTop = wallHeight(level, 0, 0, tileset);
    this.white = tileset.whiteMode ? 1 : 0;
    this.enemies.mesh.material = this.tints.enemy[this.white] as THREE.Material;
    // Figures of the last level are gone; their copies must not keep them alive.
    for (const m of this.copies.values()) m.removeFromParent();
    this.copies.clear();
  }

  /** Feet are covered first and shoulders last, so the feet decide. */
  private covered(eye: THREE.Vector3, x: number, z: number): boolean {
    const l = this.level as Level;
    return (
      isBehindWall(l, this.wallTop, eye, x, 0.1, z) ||
      isBehindWall(l, this.wallTop, eye, x + 0.35, 0.1, z - 0.35) ||
      isBehindWall(l, this.wallTop, eye, x - 0.35, 0.1, z + 0.35)
    );
  }

  /** Second mesh on the same geometry (and skeleton), a child of the original so it moves along. */
  private copy(
    source: THREE.Mesh,
    tint: readonly THREE.Material[],
    visible = true,
    geometry = source.geometry,
  ): void {
    let m = this.copies.get(source);
    if (!m) {
      const mat = tint[this.white] as THREE.Material;
      const skinned = source as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) {
        const s = new THREE.SkinnedMesh(geometry, mat);
        s.bindMode = skinned.bindMode;
        s.bind(skinned.skeleton, skinned.bindMatrix);
        m = s;
      } else m = new THREE.Mesh(source.geometry, mat);
      m.name = 'behind-wall';
      m.frustumCulled = false;
      m.renderOrder = DRAW_ORDER.behind;
      this.copies.set(source, m);
      source.add(m);
    }
    m.visible = visible;
  }

  private pushPart(p: FigurePart): void {
    let g = this.shapes.get(p.key);
    if (!g) {
      const batch = this.from.batches.getObjectByName(`figures_${p.key}`) as THREE.InstancedMesh | undefined;
      if (!batch) return;
      g = batch.geometry;
      this.shapes.set(p.key, g);
    }
    this.enemies.push(g, p.node.matrixWorld, p.local);
  }

  private pushDrones(sim: Sim, eye: THREE.Vector3, focus: { readonly x: number; readonly z: number }): void {
    const en = storeOf(sim.world, Enemy);
    const pos = storeOf(sim.world, Position);
    const all = sim.world.query(Enemy, Position);
    for (let k = 0; k < all.length; k++) {
      const id = eid(all[k] as unknown as number);
      if (en.kind[id] !== 'drone') continue;
      const x = pos.x[id] ?? 0;
      const z = pos.z[id] ?? 0;
      if (!mayShow(!!en.awake[id], (x - focus.x) ** 2 + (z - focus.z) ** 2)) continue;
      if (!isBehindWall(this.level as Level, this.wallTop, eye, x, 1.2, z)) continue;
      this.droneNode.position.set(x, DRONE.height, z);
      this.droneNode.scale.setScalar(DRONE.scale);
      this.droneNode.updateMatrixWorld();
      this.enemies.push(this.from.droneGeometry, this.droneNode.matrixWorld, null);
    }
  }

  dispose(): void {
    for (const m of this.copies.values()) m.removeFromParent();
    this.copies.clear();
    this.enemies.dispose();
    this.marker.removeFromParent();
    (this.marker.material as THREE.Material).dispose();
    for (const t of [...this.tints.player, ...this.tints.enemy]) t.dispose();
  }
}

export interface OutlineView {
  update: WallOutlines['update'];
  dispose(): void;
}

/** Builds the outlines when the mode first asks for them, and removes them when it changes. */
export function createWallOutlines(
  parent: THREE.Object3D,
  batches: THREE.Object3D,
  droneGeometry: THREE.BufferGeometry,
  markers: OutlineSources['markers'],
): OutlineView {
  let live: WallOutlines | null = null;
  return {
    update(sim, actors, eye, focus) {
      if (wallVisibility() === 'outline') {
        live ??= new WallOutlines(parent, { batches, droneGeometry, markers });
        live.update(sim, actors, eye, focus);
      } else if (live) {
        live.dispose();
        live = null;
      }
    },
    dispose: () => live?.dispose(),
  };
}
