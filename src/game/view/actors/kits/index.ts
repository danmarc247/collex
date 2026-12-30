/**
 * Bodies of the enemies of Sectors I to V: `public/assets/enemies/parts/<id>.glb`, built by
 * scripts/forge-figures.mjs (a finish on every piece, lean skeleton) or, until they are rebuilt, by
 * scripts/forge-enemy-kits.mjs. Both describe their file format. A kit replaces the plain
 * chassis (../enemyMesh.ts) and is drawn through the same batches, so a crowd stays cheap.
 *
 * The kits of a zone load before its first frame (see `prepare` in ../index.ts) and stay for the whole
 * level. Hubs and the finale have none. A kit that does not load leaves its enemies on the chassis.
 */

import * as THREE from 'three/webgpu';
import { setNeverDrawn } from '../../../../engine/warmup';
import type { EnemyKind } from '../../../../sim/level';
import type { Sim } from '../../../../sim/world/sim';
import { hash01 } from '../../fx/shared';
import type { TilesetId } from '../../level/tilesets';
import type { EnemyAnimStyle } from '../anim-table';
import type { CharacterRig } from '../character';
import { createFinishes, type SciFiChassis } from '../enemyMesh';
import type { FigureBatches, FigurePart } from '../figureBatches';
import type { Finish } from '../finish';
import { type Kit, load, plain, readKit } from './load';
import { applyLook, liftColors, lookOf } from './look';
import { Clock, type KitPart, type KitState, moved } from './motion';
import { kitsOfZone, type ZoneKits } from './table';

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

export interface FlyingKitOutline {
  pushKit(parts: readonly FigurePart[], x: number, y: number, z: number): void;
}

export interface KitBody extends SciFiChassis {
  readonly kit: string;
  readonly style: EnemyAnimStyle | null;
  /** True when the kit floats on a single `body` node instead of deforming a bone skeleton. */
  readonly flies: boolean;
  /** Floating anchor under `rig.lean` when `flies === true`, else `null`. */
  readonly body: THREE.Object3D | null;
  /** Moves the parts of an enemy that flies. Returns true only when `body`'s transform changed. */
  animate(time: number, state: KitState): boolean;
}

export class EnemyKits {
  private readonly kits = new Map<string, Kit>();
  private readonly finishes = createFinishes();
  private readonly drones = new Map<number, Clock>();
  private table: ZoneKits | null = null;
  private tableIds = new Set<string>();
  private wanted = 0;
  private houndClips: THREE.AnimationClip[] | null = null;
  private readonly node = new THREE.Object3D();
  private readonly flying = new WeakMap<Kit, readonly FigurePart[]>();

  constructor(
    private readonly batches: FigureBatches,
    private readonly figures: number,
    /** Receives the clips of four-legged enemies, to add them to the runner's. */
    private readonly onClips: (clips: readonly THREE.AnimationClip[]) => void,
    /** Low tiers give dressed drones the same shadow policy as the plain drone. */
    private readonly compact = false,
  ) {}

  /** Loads the kits of a zone and drops those of the last one. Nothing is left to load in play. */
  async prepare(tileset: TilesetId): Promise<void> {
    const turn = ++this.wanted;
    const table = kitsOfZone(tileset);
    const ids = new Set(Object.values(table ?? {}));
    const look = lookOf(tileset);
    this.table = table;
    this.tableIds = ids;
    this.drones.clear();
    applyLook(this.finishes, look);
    for (const [id, kit] of this.kits) {
      if (ids.has(id)) continue;
      this.kits.delete(id);
      this.drop(kit);
    }
    await Promise.all(
      [...ids].map(async (id) => {
        if (this.kits.has(id)) return;
        try {
          const kit = await readKit(id, this.compact);
          if (!kit.pieced) liftColors(kit.parts, look);
          await this.readClips(kit);
          if (turn !== this.wanted || this.kits.has(id)) {
            for (const g of kit.geometries) g.dispose();
            return;
          }
          this.addBatches(kit);
          this.kits.set(id, kit);
        } catch (err) {
          console.error(`Enemy kit ${id} did not load, its enemies keep the plain chassis:`, err);
        }
      }),
    );
  }

  /** The kit an enemy wears, or null for the plain chassis. */
  kitOf(sim: Sim, ent: number, kind: EnemyKind): string | null {
    const table = this.table;
    if (!table || kind === 'understudy') return null;
    // Sector II names each enemy itself: a large Proxy Frame there is a brute, a small one a smelter.
    const named = sim.sector2EntityMeta?.[ent]?.archetypeId;
    const id = named && this.tableIds.has(named) ? named : table[kind];
    return id && this.kits.has(id) ? id : null;
  }

  /** Dresses a figure in a kit. The figure's own mesh stays hidden, as with the chassis. */
  attach(rig: CharacterRig, id: string, seed: number): KitBody | null {
    const kit = this.kits.get(id);
    if (!kit) return null;
    const clock = new Clock(seed * Math.PI * 2);
    const bones = new Map<string, THREE.Object3D>();
    let body: THREE.Object3D | null = null;
    if (kit.flies) {
      body = new THREE.Object3D();
      body.name = 'body';
      rig.lean.add(body);
    } else for (const b of rig.bones) bones.set(plain(b.name), b);
    const moving: { part: KitPart; local: THREE.Matrix4 }[] = [];
    const parts: FigurePart[] = [];
    for (const part of kit.parts) {
      const node = body ?? bones.get(part.bone);
      if (!node) continue;
      const local = part.motion ? moved(part, seed, new THREE.Matrix4()) : part.local;
      if (part.motion) moving.push({ part, local });
      parts.push({ key: part.key, node, local, color: part.color });
    }
    setNeverDrawn(rig.mesh, true);
    let lastY = Number.NaN;
    return {
      kit: id,
      style: kit.style,
      flies: kit.flies,
      body,
      parts,
      animate(time, state) {
        if (!body) return false;
        const t = clock.advance(time, state);
        for (const m of moving) moved(m.part, t, m.local);
        const nextY = -kit.lowest * clock.fallen;
        if (nextY !== lastY) {
          lastY = nextY;
          body.position.y = nextY;
          return true;
        }
        return false;
      },
      dispose() {
        body?.removeFromParent();
        setNeverDrawn(rig.mesh, false);
      },
    };
  }

  /**
   * Draws an enemy that has no figure (kind `drone`). `lift` moves it off its own flying height, and
   * it banks around its middle; `hidden` is the share a cloak takes away. Returns false when it has
   * no kit.
   */
  drawDrone(
    sim: Sim,
    ent: number,
    at: {
      readonly x: number;
      readonly z: number;
      readonly lift: number;
      readonly scale: number;
      readonly hidden: number;
      readonly ailments: number;
      /** Brightness of its lamps, 1 at rest. */
      readonly glow?: number;
    },
    turn: THREE.Quaternion,
    time: number,
    state: KitState,
    outline?: FlyingKitOutline,
    castShadow?: boolean,
  ): boolean {
    const kit = this.kits.get(this.kitOf(sim, ent, 'drone') ?? '');
    if (!kit) return false;
    let clock = this.drones.get(ent);
    if (!clock) {
      clock = new Clock(hash01(ent) * Math.PI * 2);
      this.drones.set(ent, clock);
    }
    const t = clock.advance(time, state);
    const y = kit.middle * at.scale + at.lift - kit.lowest * at.scale * clock.fallen;
    const world = this.node.matrixWorld.compose(_v.set(at.x, y, at.z), turn, _scale.setScalar(at.scale));
    world.multiply(_m.makeTranslation(0, -kit.middle, 0));
    const parts = this.droneParts(kit);
    for (let i = 0; i < parts.length; i++) {
      const from = kit.parts[i] as KitPart;
      const part = parts[i] as FigurePart;
      moved(from, t, part.local as THREE.Matrix4);
      if (kit.pieced && from.lamp) part.color?.setScalar(at.glow ?? 1);
    }
    this.batches.pushFigure(
      parts,
      at.hidden,
      hash01(ent),
      0,
      at.ailments,
      !this.compact && (castShadow ?? true),
    );
    // The part matrices are shared scratch space. Consume them before the next drone.
    outline?.pushKit(parts, at.x, y - (kit.middle - kit.lowest) * at.scale, at.z);
    return true;
  }

  /** Forgets drones that are gone. */
  forgetDrones(alive: (ent: number) => boolean): void {
    for (const ent of this.drones.keys()) if (!alive(ent)) this.drones.delete(ent);
  }

  dispose(): void {
    this.wanted++;
    for (const kit of this.kits.values()) this.drop(kit);
    this.kits.clear();
    this.drones.clear();
    for (const m of Object.values(this.finishes)) m.dispose();
  }

  private async readClips(kit: Kit): Promise<void> {
    if (!kit.clips || this.houndClips) return;
    this.houndClips = (await load(`characters/${kit.clips}.glb`)).animations;
    this.onClips(this.houndClips);
  }

  /** The parts of a kit without a figure, all on one node; their places are written per drone. */
  private droneParts(kit: Kit): readonly FigurePart[] {
    let parts = this.flying.get(kit);
    if (!parts) {
      parts = kit.parts.map((p) => ({
        key: p.key,
        node: this.node,
        local: new THREE.Matrix4(),
        color: p.lamp ? p.color.clone() : p.color,
      }));
      this.flying.set(kit, parts);
    }
    return parts;
  }

  private drop(kit: Kit): void {
    this.batches.removeFigure(`kit:${kit.id}`);
    for (const g of kit.geometries) g.dispose();
  }

  private addBatches(kit: Kit): void {
    const uses = new Map<string, number>();
    for (const p of kit.parts) uses.set(p.key, (uses.get(p.key) ?? 0) + 1);
    const joints = [...uses].map(([key, copies]) => {
      const [, , index, finish] = key.split(':') as [string, string, string, Finish];
      const geometry = kit.geometries[Number(index)] as THREE.BufferGeometry;
      return { key, geometry, finish, copies, castShadow: finish !== 'optic' };
    });
    this.batches.addFigure({
      key: `kit:${kit.id}`,
      joints,
      finishes: this.finishes,
      figures: this.figures,
    });
  }
}

const _scale = new THREE.Vector3();
