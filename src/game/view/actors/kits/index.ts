/**
 * Bodies of the enemies of Sectors I to V: `public/assets/enemies/parts/<id>.glb`, built by
 * scripts/forge-figures.mjs, which describes the file format. A kit replaces the plain chassis
 * (../enemyMesh.ts) and is drawn through the same batches, so a crowd stays cheap.
 *
 * The kits of a zone load before its first frame (see `prepare` in ../index.ts) and stay for the whole
 * level. Hubs have none. A kit that does not load leaves its enemies on the chassis.
 */

import * as THREE from 'three/webgpu';
import type { EnemyKind } from '../../../../sim/level';
import type { Sim } from '../../../../sim/world/sim';
import { bandProgress } from '../../detail/crossfade';
import { CROWD_DETAIL_BAND } from '../../detail/crowdDetail';
import { simplifyCrowdGeometry } from '../../detail/crowdGeometry';
import { prepareSubpixel, subpixel } from '../../detail/subpixel';
import { hash01 } from '../../fx/shared';
import type { TilesetId } from '../../level/tilesets';
import type { EnemyAnimStyle } from '../anim-table';
import type { CharacterRig } from '../character';
import { createFinishes, type SciFiChassis } from '../enemyMesh';
import type { FigureBatches, FigurePart } from '../figureBatches';
import type { Finish } from '../finish';
import { type Crash, WRECK, Wreck } from '../reactions/deaths/wreck';
import { feelOf } from '../reactions/feel';
import type { DroneLag } from '../secondary/figures';
import { swayOf } from '../secondary/weights';
import { wearPlain } from '../skin/plain';
import { type Flier, flierOf } from '../stance/fliers';
import { heavySide } from './heavySide';
import { type Kit, load, plain, readKit } from './load';
import { applyLook, liftColors, lookOf } from './look';
import { Clock, type KitPart, type KitState, moved } from './motion';
import { bodyOf, kitsOfZone, type ZoneKits } from './table';

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

function sameKitLayout(full: Kit, crowd: Kit): boolean {
  if (full.parts.length !== crowd.parts.length || full.geometries.length !== crowd.geometries.length)
    return false;
  for (let i = 0; i < full.geometries.length; i++) {
    const near = full.geometries[i];
    const far = crowd.geometries[i];
    if (!near || !far) return false;
    const names = Object.keys(near.attributes);
    if (names.length !== Object.keys(far.attributes).length) return false;
    for (const name of names) {
      const a = near.getAttribute(name);
      const b = far.getAttribute(name);
      if (!a || !b || a.itemSize !== b.itemSize) return false;
    }
  }
  for (let i = 0; i < full.parts.length; i++) {
    const near = full.parts[i];
    const far = crowd.parts[i];
    if (!near || !far || near.key !== far.key || near.bone !== far.bone || !near.local.equals(far.local))
      return false;
  }
  return true;
}

export interface FlyingKitOutline {
  pushKit(parts: readonly FigurePart[], x: number, y: number, z: number): void;
}

export interface KitBody extends SciFiChassis {
  readonly kit: string;
  readonly style: EnemyAnimStyle | null;
  /** True when the kit floats on a single `body` node instead of deforming a bone skeleton. */
  readonly flies: boolean;
  /** Side of its heavier arm: 1 left, -1 right. */
  readonly heavy: 1 | -1;
  /** Floating anchor under `rig.lean` when `flies === true`, else `null`. */
  readonly body: THREE.Object3D | null;
  /** How far the loose parts of an enemy that flies stand open (stance/fliers.ts). */
  open: number;
  /** Moves the parts of an enemy that flies. Returns true only when `body`'s transform changed. */
  animate(time: number, state: KitState): boolean;
  /** An enemy that flies is dead since `steps`: from now on `animate` shows its wreck. */
  die(steps: number, how: Readonly<Crash>): void;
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
  private readonly locals = new WeakMap<Kit, readonly THREE.Matrix4[]>();
  private readonly wrecks = new WeakMap<Kit, Wreck>();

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
          const full = await readKit(id, this.compact);
          let kit = full;
          if (!this.compact) {
            let crowd: Kit | null = null;
            try {
              crowd = await readKit(id, true);
              for (const [i, geometry] of crowd.geometries.entries())
                wearPlain(full.geometries[i] as THREE.BufferGeometry, geometry);
              if (!sameKitLayout(full, crowd)) throw new Error('full and crowd part layouts differ');
              for (let i = 0; i < full.geometries.length; i++) {
                await simplifyCrowdGeometry(
                  full.geometries[i] as THREE.BufferGeometry,
                  crowd.geometries[i] as THREE.BufferGeometry,
                );
              }
              if (!crowd.pieced) liftColors(crowd.parts, look);
              kit = {
                ...full,
                crowdGeometries: crowd.geometries,
                crowdSkin: crowd.skin,
              };
              crowd = null;
            } catch (error) {
              console.error(`Crowd body ${id} is unavailable; its figures keep the full body:`, error);
              for (const geometry of crowd?.geometries ?? []) geometry.dispose();
              crowd?.skin?.dispose();
            }
          }
          await prepareSubpixel();
          for (const geometry of kit.geometries) subpixel(geometry);
          if (!kit.pieced) liftColors(kit.parts, look);
          await this.readClips(kit);
          if (turn !== this.wanted || this.kits.has(id)) {
            for (const g of kit.geometries) g.dispose();
            for (const g of kit.crowdGeometries ?? []) g.dispose();
            kit.skin?.dispose();
            kit.crowdSkin?.dispose();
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
    // Sector II names each enemy itself: a large Proxy Frame there is a brute, a small one a foundry hand.
    const named = sim.sector2EntityMeta?.[ent]?.archetypeId;
    const body = named && bodyOf(named, kind);
    const id = body && this.tableIds.has(body) ? body : table[kind];
    return id && this.kits.has(id) ? id : null;
  }

  /** Dresses a figure in a kit. */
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
    const wreck = body && this.wreckOf(kit);
    const locals = parts.map((p) => p.local as THREE.Matrix4);
    let death: Readonly<Crash> | null = null;
    let steps = 0;
    let shown = -1;
    const flier = flierOf(id);
    return {
      open: 0,
      kit: id,
      style: kit.style,
      flies: kit.flies,
      heavy: heavySide(kit.parts, kit.geometries),
      body,
      parts,
      animate(time, state) {
        if (!body) return false;
        const t = clock.advance(time, state);
        if (!death || !wreck || state !== 'dead') {
          for (const m of moving) moved(m.part, t, m.local, limbOf(flier, m.part, this.open));
          return false;
        }
        const now = Math.min(steps, WRECK.over);
        if (now === shown) return false;
        shown = now;
        wreck.pose(now, death, t, wreck.body(now, death, _m), locals);
        _m.decompose(body.position, body.quaternion, body.scale);
        return true;
      },
      die(since, how) {
        steps = since;
        death = how;
      },
      dispose() {
        body?.removeFromParent();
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
      /** How far its loose parts stand open (stance/fliers.ts). */
      readonly open?: number;
      /** Steps since its death. */
      readonly dead?: number;
      readonly dist2?: number;
    },
    turn: THREE.Quaternion,
    time: number,
    state: KitState,
    outline?: FlyingKitOutline,
    castShadow?: boolean,
    /** How it dies; then `turn` is only where it looks. */
    crash?: Readonly<Crash>,
    lag?: DroneLag,
  ): boolean {
    const kit = this.kits.get(this.kitOf(sim, ent, 'drone') ?? '');
    if (!kit) return false;
    const detail = this.compact
      ? 0
      : bandProgress(Math.sqrt(at.dist2 ?? 0), CROWD_DETAIL_BAND.start, CROWD_DETAIL_BAND.end);
    let clock = this.drones.get(ent);
    if (!clock) {
      clock = new Clock(hash01(ent) * Math.PI * 2);
      this.drones.set(ent, clock);
    }
    const t = clock.advance(time, state);
    const y = crash ? 0 : kit.middle * at.scale + at.lift;
    const world = this.node.matrixWorld.compose(_v.set(at.x, y, at.z), turn, _scale.setScalar(at.scale));
    const parts = this.droneParts(kit);
    if (crash) {
      const steps = Math.min(at.dead ?? 0, WRECK.over);
      const wreck = this.wreckOf(kit);
      const locals = this.locals.get(kit) as readonly THREE.Matrix4[];
      wreck.pose(steps, crash, t, wreck.body(steps, crash, _m), locals);
    } else _m.makeTranslation(0, -kit.middle, 0);
    world.multiply(_m);
    const flier = flierOf(kit.id);
    for (let i = 0; i < parts.length; i++) {
      const from = kit.parts[i] as KitPart;
      const part = parts[i] as FigurePart;
      if (!crash) moved(from, t, part.local as THREE.Matrix4, limbOf(flier, from, at.open ?? 0));
      if (kit.pieced && from.lamp) part.color?.setScalar(at.glow ?? 1);
    }
    this.batches.pushFigure(
      parts,
      at.hidden,
      hash01(ent),
      0,
      at.ailments,
      !this.compact && (castShadow ?? true),
      crash ? null : (lag?.read(world, time, at.dist2 ?? 0, state === 'frozen') ?? null),
      detail,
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
      this.locals.set(
        kit,
        parts.map((p) => p.local as THREE.Matrix4),
      );
    }
    return parts;
  }

  private wreckOf(kit: Kit): Wreck {
    let wreck = this.wrecks.get(kit);
    if (!wreck) {
      const geometryOf = (p: KitPart) => kit.geometries[Number(p.key.split(':')[2])] as THREE.BufferGeometry;
      wreck = new Wreck(kit.parts, geometryOf, kit.middle, kit.lowest, feelOf(kit.id)?.fall);
      this.wrecks.set(kit, wreck);
    }
    return wreck;
  }

  private drop(kit: Kit): void {
    this.batches.removeFigure(`kit:${kit.id}`);
    for (const g of kit.geometries) g.dispose();
    for (const g of kit.crowdGeometries ?? []) g.dispose();
    kit.skin?.dispose();
    kit.crowdSkin?.dispose();
  }

  private addBatches(kit: Kit): void {
    const uses = new Map<string, number>();
    for (const p of kit.parts) uses.set(p.key, (uses.get(p.key) ?? 0) + 1);
    const joints = [...uses].map(([key, copies]) => {
      const [, , index, finish] = key.split(':') as [string, string, string, Finish];
      const geometry = kit.geometries[Number(index)] as THREE.BufferGeometry;
      const { bone, local, motion } = kit.parts.find((p) => p.key === key) as KitPart;
      const sway = swayOf({ bone, local, swings: motion?.type === 'swing' }, geometry, kit.clips !== null);
      const crowdGeometry = kit.crowdGeometries?.[Number(index)];
      const crowdSway = crowdGeometry
        ? swayOf({ bone, local, swings: motion?.type === 'swing' }, crowdGeometry, kit.clips !== null)
        : null;
      return {
        key,
        geometry,
        crowdGeometry,
        finish,
        copies,
        castShadow: finish !== 'optic',
        sway,
        crowdSway,
      };
    });
    this.batches.addFigure({
      key: `kit:${kit.id}`,
      joints,
      finishes: this.finishes,
      figures: this.figures,
      skin: kit.skin,
    });
  }
}

const _scale = new THREE.Vector3();
const limbOf = (flier: Flier | null, { motion }: KitPart, open: number): number =>
  flier && motion ? flier.limb(motion.axis.y, motion.speed, open) : 0;
