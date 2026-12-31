/**
 * Close to the player walls drop to a low edge (`lowWalls.ts`). Whatever a wall still covers shows through
 * it: the player, awake enemies within SEEN metres and attack markers. At most three draw calls (player,
 * all enemies, all markers), plus one per covered boss with a shared skin and one per covered boss line;
 * none for what is not covered.
 */

import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import type { Level } from '../../../sim/level';
import { observedEnemy, observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import type { FigureBatches, FigurePart } from '../actors/figureBatches';
import { HALL, isFinaleArena } from '../level/finaleHall/layout';
import { resolveTileset } from '../level/tilesets';
import { wallHeight } from '../level/walls/wallGeometry';
import { BEHIND_TINT, createFigureBehind, createMarkerBehind, DRAW_ORDER } from './behindMaterials';
import { BodyBlobs } from './bodyBlobs';
import { BossLinesBehind } from './bossLinesBehind';
import { createLowWalls, placeLowWalls } from './lowWalls';
import { isBehindWall, isColumnCovered } from './sight';

/** Enemies farther away than this stay hidden, in metres. */
export const SEEN = 18;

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
  readonly compactOutlines?: boolean;
  /** Knows the geometry of every kind of part. */
  readonly batches: Pick<FigureBatches, 'shape'>;
  readonly droneGeometry: THREE.BufferGeometry;
  readonly markers: {
    readonly mesh: THREE.InstancedMesh;
    readonly isAttack: THREE.Node<'float'>;
    readonly attackCount?: number;
    readonly attackEnd?: number;
  };
  /** Warning lines of bosses that have no floor marker. */
  readonly bossLines: ConstructorParameters<typeof BossLinesBehind>[0];
}

/** An enemy the player may know about: awake, near, and no part of it faded by a cloak (0 none .. 1 gone). */
export function mayShow(awake: boolean, dist2: number, faded = 0): boolean {
  return awake && faded <= 0 && dist2 <= SEEN * SEEN;
}

export class WallOutlines {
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
  private readonly enemies: BodyBlobs;
  private copies = new WeakMap<THREE.Mesh, THREE.Mesh>();
  private readonly allCopies = new Set<THREE.Mesh>();
  private readonly frameCopies = new Set<THREE.Mesh>();
  private readonly marker: THREE.InstancedMesh;
  private readonly bossLines: BossLinesBehind;
  private readonly onWhite = uniform(0);
  private readonly eye = new THREE.Vector3();
  /** Undefined in the last arena, where walls are a curb. */
  private low: ReturnType<typeof createLowWalls> | undefined;
  private level: Level | null = null;
  private wallTop = 0;
  private white = 0;

  constructor(
    parent: THREE.Object3D,
    private readonly from: OutlineSources,
  ) {
    this.enemies = new BodyBlobs(this.tints.enemy[0], from.compactOutlines);
    const { mesh, isAttack } = from.markers;
    this.marker = new THREE.InstancedMesh(
      mesh.geometry,
      createMarkerBehind(mesh.material as THREE.NodeMaterial, this.onWhite, isAttack),
      mesh.instanceMatrix.count,
    );
    this.marker.instanceMatrix = mesh.instanceMatrix;
    this.marker.name = 'markers_behind_wall';
    this.marker.frustumCulled = false;
    this.marker.renderOrder = DRAW_ORDER.behind;
    this.marker.count = 0;
    parent.add(this.enemies.mesh, this.marker);
    this.bossLines = new BossLinesBehind(from.bossLines, this.onWhite);
  }

  /** Before the figures of a frame are placed; `finish` after them. */
  begin(level: Level, eye: THREE.Vector3, player?: { x: number; z: number }, calm = false): void {
    if (level !== this.level) this.enter(level);
    this.eye.copy(eye);
    if (this.low && player) placeLowWalls(this.low, eye, player, this.wallTop, calm, level);
    this.enemies.begin();
  }

  finish(sim: Sim, actors: readonly OutlineActor[]): void {
    for (const m of this.frameCopies) m.visible = false;
    this.frameCopies.clear();
    const snapshot = observeWorld(sim);
    for (const a of actors) {
      const player = a.type === 'player';
      if (!player && (a.type !== 'enemy' || a.corpse || !a.onScreen)) continue;
      if (
        !player &&
        !mayShow(!!observedEnemy(snapshot, a.ent)?.enemy.awake, a.dist2, a.rig.mesh.userData.dissolve)
      )
        continue;
      // Do not flash the whole player silhouette when only a boot or an offset
      // shoulder ray touches a side wall. Test the centre of the torso.
      const covered = player
        ? isBehindWall(this.level as Level, this.wallTop, this.eye, a.x, 0.9, a.z, this.low)
        : isColumnCovered(this.level as Level, this.wallTop, this.eye, a.x, a.z, this.low);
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
    this.enemies.end();
    const { mesh, attackCount, attackEnd } = this.from.markers;
    const markerCount =
      attackCount !== undefined ? (attackCount > 0 ? (attackEnd ?? mesh.count) : 0) : mesh.count;
    this.marker.count = markerCount;
    this.marker.visible = mesh.visible && markerCount > 0;
    this.bossLines.update(this.level as Level, this.wallTop, this.eye);
  }

  private enter(level: Level): void {
    this.level = level;
    const tileset = resolveTileset(level);
    this.low = isFinaleArena(level) ? undefined : createLowWalls();
    this.wallTop = isFinaleArena(level) ? HALL.curb : wallHeight(level, 0, 0, tileset);
    this.white = tileset.whiteMode ? 1 : 0;
    this.onWhite.value = this.white;
    this.enemies.mesh.material = this.tints.enemy[this.white] as THREE.Material;
    // Figures of the last level are gone; their copies must not keep them alive.
    for (const m of this.allCopies) dropDrawn(m);
    this.allCopies.clear();
    this.frameCopies.clear();
    this.copies = new WeakMap();
  }

  /** Second mesh on the same geometry (and skeleton), a child of the original so it moves along. */
  private copy(
    source: THREE.Mesh,
    tint: readonly THREE.Material[],
    visible = true,
    geometry = source.geometry,
  ): void {
    const mat = tint[this.white] as THREE.Material;
    let m = this.copies.get(source);
    if (!m) {
      const skinned = source as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) {
        const s = new THREE.SkinnedMesh(geometry, mat);
        s.bindMode = skinned.bindMode;
        s.bind(skinned.skeleton, skinned.bindMatrix);
        m = s;
      } else m = new THREE.Mesh(geometry, mat);
      m.name = 'behind-wall';
      m.frustumCulled = false;
      m.renderOrder = DRAW_ORDER.behind;
      this.copies.set(source, m);
      this.allCopies.add(m);
      source.add(m);
    } else if (m.material !== mat) {
      m.material = mat;
    }
    m.visible = visible;
    this.frameCopies.add(m);
  }

  private pushPart(p: FigurePart): void {
    const shape = this.from.batches.shape(p.key);
    if (shape) this.enemies.push(shape, p.node.matrixWorld, p.local);
  }

  /** Use the interpolated position, cloak and kit of the drone actually being drawn. */
  readonly mayShowDrone = mayShow;

  pushDrone(world: THREE.Matrix4, x: number, y: number, z: number): void {
    if (!isBehindWall(this.level as Level, this.wallTop, this.eye, x, y, z, this.low)) return;
    this.enemies.push(this.from.droneGeometry, world, null);
  }

  pushKit(parts: readonly FigurePart[], x: number, y: number, z: number): void {
    if (!isBehindWall(this.level as Level, this.wallTop, this.eye, x, y, z, this.low)) return;
    for (const part of parts) this.pushPart(part);
  }

  dispose(): void {
    for (const m of this.allCopies) dropDrawn(m);
    this.allCopies.clear();
    this.frameCopies.clear();
    this.copies = new WeakMap();
    this.enemies.dispose();
    this.bossLines.dispose();
    this.marker.removeFromParent();
    this.marker.dispose();
    (this.marker.material as THREE.Material).dispose();
    for (const t of [...this.tints.player, ...this.tints.enemy]) t.dispose();
  }
}
