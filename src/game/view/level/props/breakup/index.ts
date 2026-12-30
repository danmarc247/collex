/**
 * Breaking furniture: every object that can break has its pieces ready when the Zone is shown. A break event sends
 * them off; the simulation knows nothing of them.
 */
import type * as THREE from 'three/webgpu';
import type { Level, PropKind } from '../../../../../sim/level';
import type { SimEvent } from '../../../../../sim/world/events';
import type { FrameInfo, ViewContext } from '../../../types';
import type { ZonePalette } from '../../harmony/zonePalettes';
import { Afterlife } from './after';
import { Blows } from './blow';
import { AUDIBLE, Landings, landingSound } from './landing';
import { type Piece, piecesOf } from './piece';
import { PieceMesh } from './pieceMesh';
import { type Broken, LIMITS, Pool } from './pool';
import { Room } from './room';

/** The model an object stands there with. */
export interface Standing {
  readonly geometry: THREE.BufferGeometry;
  readonly scale: number;
}
export interface BreakupOptions {
  readonly level: Level;
  readonly material: THREE.Material;
  readonly palette: ZonePalette | undefined;
  /** Fewer pieces, for the low tiers. */
  readonly few: boolean;
  readonly modelOf: (index: number) => Standing | undefined;
}

/** Longest time shown at once: after a hitch the pieces go on where they were. */
const LONGEST = 0.05;
/** Large pieces make room for attack warnings. Looked at in turns, a quarter in each picture. */
const COVERS = 0.16;
const TURNS = 4;

export class Breakup {
  readonly mesh: THREE.Mesh | null;
  readonly pool: Pool;
  private readonly batch: PieceMesh | null;
  private readonly sets = new Map<THREE.BufferGeometry, Piece[]>();
  private readonly blows = new Blows();
  private readonly landings = new Landings();
  private readonly after = new Afterlife();
  private last: number | null = null;
  private turn = 0;

  constructor(private readonly options: BreakupOptions) {
    const { level, few, palette, modelOf, material } = options;
    level.props.forEach((p, i) => {
      const model = p.breakable ? modelOf(i) : undefined;
      if (!model || this.sets.has(model.geometry)) return;
      this.sets.set(
        model.geometry,
        piecesOf(model.geometry, p.kind, palette, few, level.seed + this.sets.size),
      );
    });
    const limits = few ? LIMITS.few : LIMITS.full;
    this.pool = new Pool(limits, new Room(level), level.seed);
    const all = [...this.sets.values()].flat();
    this.batch = all.length ? new PieceMesh(limits.flying + limits.resting, material) : null;
    this.mesh = this.batch?.mesh ?? null;
  }

  update(events: readonly SimEvent[], frame: FrameInfo, ctx: ViewContext): void {
    if (!this.batch) return;
    const { time } = frame;
    this.blows.note(events, time);
    const broken: (Broken & { kind: PropKind })[] = [];
    events.forEach((e, at) => {
      if (e.type !== 'propBreak') return;
      const [kind, tag] = e.kind.split('#');
      const index = Number(tag);
      const prop = this.options.level.props[index];
      const model = this.options.modelOf(index);
      const pieces = model && this.sets.get(model.geometry);
      if (!prop || !model || !pieces?.length) return;
      broken.push({
        index,
        kind: prop.kind,
        x: prop.x,
        z: prop.z,
        yaw: prop.yaw ?? (prop.rot * Math.PI) / 2,
        scale: model.scale,
        pieces,
        blow: this.blows.of(events, at, kind ?? '', prop.x, prop.z, time, frame.focus),
      });
    });
    for (const b of broken) this.after.begin(b.kind, this.pool.add(b, broken.length, ctx.reducedMotion));
    // The clock of the game: pieces stand still in a pause and in a hit stop.
    const dt = this.last === null ? 0 : Math.min(LONGEST, Math.max(0, time - this.last));
    this.last = time;
    const ahead = this.pool.step(dt);
    this.tell(time, dt, ctx);
    this.batch.update(this.pool.bodies, ahead);
  }

  private tell(time: number, dt: number, ctx: ViewContext): void {
    const { bodies } = this.pool;
    ctx.breakup ??= { cues: [] };
    const { cues, warned } = ctx.breakup;
    cues.length = 0;
    if (dt > 0) this.after.update(dt, ctx.reducedMotion || !!ctx.reduceFlashing, cues);
    const hits = bodies.filter((b) => b.hit > AUDIBLE && !b.piece?.chip);
    hits.sort((a, b) => b.hit * (0.3 + (b.piece?.weight ?? 0)) - a.hit * (0.3 + (a.piece?.weight ?? 0)));
    for (const b of hits) {
      const { material, weight } = b.piece as Piece;
      const { x, z } = b.at;
      if (ctx.airSounds) this.landings.play(landingSound(material, weight), x, z, time, ctx.airSounds);
      cues.push({ type: 'land', x, z, weight, speed: b.hit, material });
    }
    this.turn = (this.turn + 1) % TURNS;
    bodies.forEach((b, i) => {
      b.hit = 0;
      if (!warned || b.phase !== 'resting' || i % TURNS !== this.turn) return;
      const reach = Math.max(b.half.x, b.half.y, b.half.z);
      if (reach > COVERS && warned(b.at.x, b.at.z, reach)) this.pool.leave(b);
    });
  }

  dispose(): void {
    this.batch?.dispose();
    for (const set of this.sets.values()) for (const p of set) p.geometry.dispose();
  }
}
