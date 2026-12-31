/**
 * Lays the litter of a level: a pure function of the level, its seed and what has to stay free.
 *
 * Nothing is strewn evenly. A sweeper gives up in a corner and leaves a heap with its dust; a machine that was
 * moved leaves a trail that thins out; round things roll until the foot of a wall stops them; paper drifts to
 * the walls. In the open, and above all where people walk, almost nothing stays.
 */
import { type Level, levelRoute, type PropKind } from '../../../../sim/level';
import { routeWearPlan } from '../floor/routeWear';
import { seedOf, type ViewRng, viewRng } from '../rng';
import { type Disc, DiscGrid, type Ground, readGround, type Spot } from './ground';
import { type LitterPart, type LitterRow, PART_HABITS, partsOf } from './litterTable.data';
import { type PartSize, partSize } from './parts';

export interface LitterPiece extends Spot {
  readonly part: LitterPart;
  readonly yaw: number;
  readonly scale: number;
  /** Lightness of this piece against the others of its kind. */
  readonly tone: number;
  /** 0 to 1: a quality tier draws the pieces below its share. */
  readonly rank: number;
}

/** Dust that stays behind where something was swept together. */
export interface Smudge extends Spot {
  readonly yaw: number;
  readonly halfX: number;
  readonly halfZ: number;
}

export interface LitterPlan {
  readonly pieces: readonly LitterPiece[];
  readonly smudges: readonly Smudge[];
}

/** Metres no part comes closer to a gate, a station, a hazard or the place of a drop. */
export const CLEARANCE = 0.9;

const SALT = 0x6217;
/** Smallest and largest copy of a part. */
export const SIZE = [1.05, 1.5] as const;
/** A floor cell counts as beside a wall up to this distance of its middle, in metres. */
const BESIDE = 1.1;
/** How often each habit shows, per floor cell beside a wall (`open`: per other cell). */
const OFTEN = { heap: 1 / 34, roll: 1 / 13, drift: 0.5, open: 0.07 } as const;
const HEAP = { pieces: [9, 17], apart: 6, own: 0.65 } as const;
/** Share of the machines that left a trail. */
const TRAIL = { share: 0.4, pieces: [4, 8] } as const;
/** Feet keep this strip along the shortest way almost clean, in metres. */
const WALKED = 1.3;
const LEFT_ON_THE_WAY = 0.15;

/** Things that drop parts when they run, are repaired or are pushed. */
const MACHINES: ReadonlySet<PropKind> = new Set<PropKind>([
  'ac_unit',
  'cable_spool',
  'cart',
  'dumpster',
  'floodlight_stand',
  'locker',
  'pipe',
  'scaffold',
  'telescreen',
  'terminal',
  'vending',
]);

const between = (rng: ViewRng, [low, high]: readonly [number, number]) =>
  low + Math.floor(rng() * (high - low + 1));
/** About normal, within -1 and 1. */
const bell = (rng: ViewRng) => (rng() + rng() + rng()) / 1.5 - 1;

type Habit = 'heap' | 'trail' | 'roll' | 'drift';

class Floor {
  readonly pieces: LitterPiece[] = [];
  readonly ground: Ground;
  readonly street: Level | undefined;
  private readonly taken = new DiscGrid(1);
  private readonly free = new DiscGrid(4);
  private readonly sizes = new Map<LitterPart, PartSize>();
  private readonly parts: readonly LitterPart[];

  constructor(
    readonly level: Level,
    row: LitterRow,
    keepFree: readonly Disc[],
    readonly rng: ViewRng,
  ) {
    this.street = routeWearPlan(level);
    this.ground = readGround(level);
    this.parts = partsOf(row).map(([part]) => part);
    for (const part of this.parts) this.sizes.set(part, partSize(part));
    for (const disc of keepFree) this.free.add({ ...disc, radius: disc.radius + CLEARANCE });
    for (const p of level.props) this.taken.add({ x: p.x, z: p.z, radius: p.solid ? 0.42 : 0.25 });
  }

  pick(habit: Habit): LitterPart | undefined {
    const weights = this.parts.map((part) => PART_HABITS[part][habit]);
    let left = this.rng() * weights.reduce((sum, w) => sum + w, 0);
    return this.parts.find((_, i) => {
      left -= weights[i] ?? 0;
      return left < 0;
    });
  }

  /** `crowd` below 1 lets the pieces of a heap touch. */
  lay(part: LitterPart | undefined, at: Spot, yaw: number, scale: number, crowd = 1): boolean {
    const size = part && this.sizes.get(part);
    if (!size) return false;
    const reach = Math.max(size.halfX, size.halfZ) * scale;
    const { x, z } = at;
    // A tilted shard can put its far corner into a lowered wall even when its centre is clear.
    const radius = Math.hypot(size.halfX, size.halfZ) * scale;
    const inset = this.street ? radius : 0.03 + reach * 0.6;
    if (!this.ground.open(x, z) || this.ground.wallGap(x, z) < inset) return false;
    if (!this.free.clear(x, z, radius)) return false;
    if (!this.taken.clear(x, z, reach, crowd)) return false;
    this.taken.add({ x, z, radius: reach });
    this.pieces.push({ part, x, z, yaw, scale, tone: 0.78 + this.rng() * 0.3, rank: this.rng() });
    return true;
  }

  /** The parts are modelled true to life. From the play camera that is too small to read. */
  size(): number {
    return SIZE[0] + this.rng() * (SIZE[1] - SIZE[0]);
  }

  turn(): number {
    return this.rng() * 2 * Math.PI;
  }

  isFree(at: Spot, radius: number): boolean {
    return this.free.clear(at.x, at.z, radius);
  }
}

/** Heaps in the most closed corners first, dust under each. */
function sweep(floor: Floor, beside: readonly Spot[], amount: number): Smudge[] {
  const { rng, ground } = floor;
  const smudges: Smudge[] = [];
  const corners = beside
    .map((cell) => ({ cell, side: ground.wallSide(cell.x, cell.z) }))
    // A corner is closed on two sides. A little chance lets a long straight wall have one as well.
    .map((c) => ({ ...c, order: c.side.share + rng() * 0.35 }))
    .sort((a, b) => b.order - a.order);
  const wanted = Math.round(beside.length * OFTEN.heap * amount);
  for (const { cell, side } of corners) {
    if (smudges.length >= wanted) break;
    if (smudges.some((s) => Math.hypot(s.x - cell.x, s.z - cell.z) < HEAP.apart)) continue;
    const push = Math.max(0, ground.wallGap(cell.x, cell.z) - 0.3);
    const heart = { x: cell.x + side.x * push, z: cell.z + side.z * push };
    if (!floor.isFree(heart, 0.8)) continue;
    const main = floor.pick('heap');
    const n = between(rng, HEAP.pieces);
    let laid = 0;
    for (let i = 0; i < n * 2 && laid < n; i++) {
      const along = bell(rng) * 0.85;
      const out = Math.abs(bell(rng)) * 0.7 - 0.12;
      const at = {
        x: heart.x - side.z * along - side.x * out,
        z: heart.z + side.x * along - side.z * out,
      };
      const part = rng() < HEAP.own ? main : floor.pick('heap');
      if (floor.lay(part, at, floor.turn(), floor.size(), 0.55)) laid++;
    }
    if (laid > 0) smudges.push({ ...heart, yaw: Math.atan2(-side.x, -side.z), halfX: 0.95, halfZ: 0.62 });
  }
  return smudges;
}

/** Pieces behind a machine, close together at first and further apart with every step. */
function trail(floor: Floor, amount: number): void {
  const { rng, ground } = floor;
  for (const prop of floor.level.props) {
    if (!MACHINES.has(prop.kind) || rng() >= TRAIL.share * amount) continue;
    const side = ground.wallSide(prop.x, prop.z);
    // Along the wall it stands at; in the open, anywhere.
    let heading =
      side.share > 0
        ? Math.atan2(-side.z, -side.x) + (rng() < 0.5 ? 1 : -1) * (1 + rng() * 0.6)
        : floor.turn();
    const main = floor.pick('trail');
    let at: Spot = { x: prop.x, z: prop.z };
    let pace = 0.62;
    const n = between(rng, TRAIL.pieces);
    for (let i = 0; i < n; i++) {
      at = { x: at.x + Math.cos(heading) * pace, z: at.z + Math.sin(heading) * pace };
      const stray = bell(rng) * 0.16;
      const place = { x: at.x - Math.sin(heading) * stray, z: at.z + Math.cos(heading) * stray };
      floor.lay(rng() < 0.8 ? main : floor.pick('trail'), place, floor.turn(), floor.size() - i * 0.04);
      heading += bell(rng) * 0.35;
      pace = 0.22 + i * 0.11 + rng() * 0.12;
    }
  }
}

/** Two to four round things in the joint between floor and wall, lying along it. */
function roll(floor: Floor, beside: readonly Spot[], amount: number): void {
  const { rng, ground } = floor;
  const groups = Math.round(beside.length * OFTEN.roll * amount);
  for (let g = 0; g < groups; g++) {
    const cell = beside[Math.floor(rng() * beside.length)];
    const part = floor.pick('roll');
    if (!cell || !part) continue;
    const { halfX, halfZ } = partSize(part);
    const rest = floor.street
      ? 0.02 + Math.hypot(halfX, halfZ) * SIZE[1]
      : 0.05 + Math.max(halfX, halfZ) * 0.75;
    let along = 0;
    for (let i = between(rng, [2, 4]); i > 0; i--) {
      const from = { x: cell.x, z: cell.z };
      const side = ground.wallSide(from.x, from.z);
      const start = { x: from.x - side.z * along, z: from.z + side.x * along };
      const push = ground.wallGap(start.x, start.z) - rest;
      const at = { x: start.x + side.x * push, z: start.z + side.z * push };
      floor.lay(part, at, Math.atan2(side.x, side.z) + bell(rng) * 0.3, floor.size());
      along += 0.24 + rng() * 0.5;
    }
  }
}

/** Single things: many near the walls, few in the open, hardly any where people walk. */
function drift(floor: Floor, beside: readonly Spot[], amount: number): void {
  const { rng, ground } = floor;
  for (let i = Math.round(beside.length * OFTEN.drift * amount); i > 0; i--) {
    const cell = beside[Math.floor(rng() * beside.length)];
    if (!cell) return;
    const side = ground.wallSide(cell.x, cell.z);
    const lean = rng() * 0.5;
    const at = {
      x: cell.x + side.x * lean + (rng() - 0.5) * 0.9,
      z: cell.z + side.z * lean + (rng() - 0.5) * 0.9,
    };
    floor.lay(floor.pick('drift'), at, floor.turn(), floor.size());
  }
  const way = new DiscGrid(4);
  for (const p of levelRoute(floor.street ?? floor.level)) way.add({ ...p, radius: WALKED });
  for (const cell of ground.cells) {
    if (rng() >= OFTEN.open * amount || ground.wallGap(cell.x, cell.z) < BESIDE) continue;
    if (!way.clear(cell.x, cell.z, 0) && rng() >= LEFT_ON_THE_WAY) continue;
    const at = { x: cell.x + (rng() - 0.5) * 0.9, z: cell.z + (rng() - 0.5) * 0.9 };
    floor.lay(floor.pick('drift'), at, floor.turn(), floor.size());
  }
}

export function placeLitter(level: Level, row: LitterRow, keepFree: readonly Disc[]): LitterPlan {
  const floor = new Floor(level, row, keepFree, viewRng(seedOf(level.seed, level.depth, SALT)));
  const beside = floor.ground.cells.filter((c) => floor.ground.wallGap(c.x, c.z) < BESIDE);
  const smudges = sweep(floor, beside, row.amount);
  trail(floor, row.amount);
  roll(floor, beside, row.amount);
  drift(floor, beside, row.amount);
  return { pieces: floor.pieces, smudges };
}
