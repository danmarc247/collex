import { hexToWorld } from '../core';
import type { Item } from '../items';
import { LevelBuilder } from './builder';
import type { Level, LevelLight, PropKind } from './schema';
import { Surface } from './schema';
import type { PaletteName, SurfaceId } from './tuning';
import { PALETTE } from './tuning';

/** Stable identifier for the Zone 0 Prologue Corridor (belongs to Sector 1 / corroded_noir). */
export const PROLOGUE_ZONE_ID = 'zone0_prologue' as const;

/** Odd default seed so `sectorTileset('tenement', seed, 0)` resolves to `corroded_noir`. */
export const PROLOGUE_DEFAULT_SEED = 1;

const GRID_W = 52;
const GRID_H = 34;

/** Cells of the tutorial steps on the way: east, round a corner to the south, and east again. */
const START_CELL = { col: 4, row: 7 } as const;
const DASH_CELL = { col: 17, row: 7 } as const;
/** In the south corridor, before the hostiles of the encounter bay notice the player. */
const COMBAT_CELL = { col: 29, row: 14 } as const;
/** Where the guaranteed drop appears. */
const DROP_CELL = { col: 35, row: 25 } as const;
const EXIT_CELL = { col: 47, row: 25 } as const;
/** Metres before a place at which it counts as reached. */
const PLACE_REACH = 1;
/** First column of the exit bay. */
const EXIT_BAY_COL = 43;

const LIGHT_LOOK: Record<LevelLight['kind'], { y: number; intensity: number; radius: number }> = {
  tube: { y: 3.0, intensity: 7, radius: 7 },
  sign: { y: 2.6, intensity: 7, radius: 7 },
  flood: { y: 3.4, intensity: 12, radius: 10 },
  crt: { y: 2.3, intensity: 5, radius: 5 },
  sodium: { y: 3.3, intensity: 11, radius: 9 },
  barrel_fire: { y: 2.3, intensity: 8, radius: 6 },
  emergency: { y: 2.8, intensity: 6, radius: 6 },
};

function addLight(
  b: LevelBuilder,
  kind: LevelLight['kind'],
  cx: number,
  cy: number,
  color: PaletteName,
  flicker: LevelLight['flicker'] = 'steady',
  rot = 0,
): void {
  const look = LIGHT_LOOK[kind];
  b.lights.push({
    kind,
    x: cx + 0.5,
    y: look.y,
    z: cy + 0.5,
    color: PALETTE[color],
    intensity: look.intensity,
    radius: look.radius,
    flicker,
    rot: rot & 3,
  });
}

function fillSurface(
  b: LevelBuilder,
  x0: number,
  y0: number,
  w: number,
  h: number,
  surface: SurfaceId,
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      b.setFloor(x, y, surface);
    }
  }
}

/**
 * The prologue: about 56 m from the start to the exit, with two bends so that each step of the tutorial
 * is out of sight of the next one.
 *  1. Spawn bay and first half of the east corridor: move
 *  2. Grated seam in the east corridor: dash
 *  3. Round the corner, down the south corridor, encounter bay: three level 1 hostiles, then the first drop
 *  4. Neck and exit bay: gate to Outpost-04
 */
export function buildPrologueCorridorLevel(seed = PROLOGUE_DEFAULT_SEED): Level {
  const b = new LevelBuilder(GRID_W, GRID_H);

  // Spawn bay
  fillSurface(b, 2, 4, 8, 8, Surface.CONCRETE);
  fillSurface(b, 3, 6, 7, 4, Surface.ASPHALT);
  // East corridor with alcoves for lamps and props, and the grated seam
  fillSurface(b, 10, 5, 22, 6, Surface.CONCRETE);
  fillSurface(b, 10, 6, 20, 4, Surface.ASPHALT);
  for (const x of [12, 21]) {
    fillSurface(b, x, 4, 3, 1, Surface.CONCRETE);
    fillSurface(b, x, 11, 3, 1, Surface.CONCRETE);
  }
  fillSurface(b, 17, 5, 2, 6, Surface.GRATE);
  // South corridor
  fillSurface(b, 26, 11, 6, 9, Surface.CONCRETE);
  fillSurface(b, 27, 10, 4, 10, Surface.ASPHALT);
  fillSurface(b, 25, 14, 1, 3, Surface.CONCRETE);
  // Encounter bay
  fillSurface(b, 24, 20, 13, 11, Surface.CONCRETE);
  fillSurface(b, 26, 22, 9, 7, Surface.LINOLEUM);
  fillSurface(b, 25, 30, 11, 1, Surface.GRATE);
  // Neck and exit bay
  fillSurface(b, 37, 23, 6, 6, Surface.ASPHALT);
  fillSurface(b, 43, 22, 8, 8, Surface.CONCRETE);
  fillSurface(b, 44, 23, 6, 6, Surface.LINOLEUM);

  b.enclose();

  b.rooms.push(
    { id: 0, x: 2, y: 4, w: 8, h: 8, kind: 'start', zone: 'tenement', anchor: true },
    { id: 1, x: 10, y: 5, w: 22, h: 6, kind: 'corridor', zone: 'tenement', anchor: false },
    { id: 2, x: 26, y: 11, w: 6, h: 9, kind: 'corridor', zone: 'tenement', anchor: false },
    // The room before the exit has to be an elite room: it guards the exit.
    { id: 3, x: 24, y: 20, w: 13, h: 11, kind: 'elite', zone: 'tenement', anchor: true },
    { id: 4, x: 37, y: 22, w: 14, h: 8, kind: 'exit', zone: 'tenement', anchor: true },
  );
  b.links.push([0, 1], [1, 2], [2, 3], [3, 4]);

  // The lane stays free of props and follows the bends.
  const keepFree = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.lane[b.idx(x, y)] = 1;
  };
  keepFree(2, 6, 30, 9);
  keepFree(27, 6, 30, 27);
  keepFree(27, 24, 50, 27);

  b.reserve(START_CELL.col, START_CELL.row, 2);
  b.reserve(DROP_CELL.col, DROP_CELL.row, 1);
  b.reserve(EXIT_CELL.col, EXIT_CELL.row, 2);
  b.stations.push({ kind: 'exit', x: EXIT_CELL.col + 0.5, z: EXIT_CELL.row + 0.5, rot: 3 });

  // Three level 1 hostiles, asleep until the player comes round the corner.
  const enemySpawns: readonly { kind: 'drone' | 'standin'; x: number; y: number; species: string }[] = [
    { kind: 'drone', x: 29, y: 24, species: 'Noir_drifter' },
    { kind: 'standin', x: 33, y: 23, species: 'Noir_standin' },
    { kind: 'drone', x: 33, y: 28, species: 'Noir_drifter' },
  ];
  for (const s of enemySpawns) {
    b.reserve(s.x, s.y, 1);
    b.spawns.push({
      kind: s.kind,
      x: s.x + 0.5,
      z: s.y + 0.5,
      pack: 1,
      room: 3,
      elite: false,
      species: s.species,
    });
  }

  // Breakable things along the walls and in the alcoves.
  const edgeProps: readonly [PropKind, number, number][] = [
    // Spawn bay
    ['crate', 3, 4],
    ['telescreen', 7, 4],
    ['chair', 3, 11],
    ['table', 7, 11],
    // East corridor
    ['crate', 13, 4],
    ['chair', 13, 11],
    ['telescreen', 22, 4],
    ['crate', 22, 11],
    ['cable_spool', 31, 5],
    // South corridor
    ['crate', 25, 15],
    ['chair', 31, 17],
    // Encounter bay
    ['crate', 24, 20],
    ['table', 34, 20],
    ['chair', 25, 30],
    ['telescreen', 31, 30],
    ['crate', 36, 30],
    // Exit bay
    ['crate', 44, 22],
    ['telescreen', 48, 22],
    ['chair', 45, 29],
  ];
  for (const [kind, cx, cy] of edgeProps) {
    b.addProp(kind, cx, cy, b.faceAwayFromWall(cx, cy));
  }

  // Pools of light: sodium where something is to be done, cyan along the way.
  addLight(b, 'sodium', 4, 4, 'sodium', 'steady', 0);
  addLight(b, 'tube', 9, 5, 'cyan', 'steady', 0);
  addLight(b, 'tube', 13, 11, 'cyan', 'buzz', 2);
  addLight(b, 'sodium', 17, 5, 'sodium', 'steady', 0);
  addLight(b, 'tube', 22, 4, 'cyan', 'steady', 0);
  // The corner and the way south
  addLight(b, 'sodium', 29, 5, 'sodium', 'steady', 0);
  addLight(b, 'tube', 26, 12, 'cyan', 'steady', 1);
  addLight(b, 'tube', 31, 16, 'cyan', 'buzz', 3);
  // Encounter bay, with a lamp of its own over the drop
  addLight(b, 'flood', 25, 25, 'sodium', 'steady', 0);
  addLight(b, 'tube', 25, 21, 'cyan', 'steady', 0);
  addLight(b, 'sodium', DROP_CELL.col, 22, 'sodium', 'steady', 0);
  addLight(b, 'tube', 34, 30, 'cyan', 'steady', 2);
  // Neck and exit bay
  addLight(b, 'tube', 40, 23, 'cyan', 'steady', 0);
  addLight(b, 'sodium', 44, 28, 'sodium', 'steady', 2);
  addLight(b, 'sign', 49, 23, 'cyan', 'pulse', 3);

  const level = b.toLevel(
    'tenement',
    seed | 0,
    0,
    { x: START_CELL.col + 0.5, z: START_CELL.row + 0.5 },
    { x: EXIT_CELL.col + 0.5, z: EXIT_CELL.row + 0.5 },
  );
  level.v = 1;
  level.zoneId = PROLOGUE_ZONE_ID;
  return level;
}

/** Middle of the way as corner points: start, seam, first corner, second corner, exit. */
export function prologueRoute(): { x: number; z: number }[] {
  return [
    START_CELL,
    DASH_CELL,
    { col: COMBAT_CELL.col, row: DASH_CELL.row },
    COMBAT_CELL,
    { col: COMBAT_CELL.col, row: EXIT_CELL.row },
    EXIT_CELL,
  ].map(({ col, row }) => hexToWorld(col, row));
}

/** Where the steps of the tutorial happen; `turned` marks a place that is crossed southwards. */
export function prologuePlaces(): Record<
  'dash' | 'combat' | 'exit',
  { x: number; z: number; turned: boolean }
> {
  return {
    dash: { ...hexToWorld(DASH_CELL.col, DASH_CELL.row), turned: false },
    combat: { ...hexToWorld(COMBAT_CELL.col, COMBAT_CELL.row), turned: true },
    exit: { ...hexToWorld(EXIT_BAY_COL, EXIT_CELL.row), turned: false },
  };
}

/** How many of the places dash seam, encounter bay and exit bay lie at or behind a point of the way. */
export function prologuePlacesReached(p: { x: number; z: number }): 0 | 1 | 2 | 3 {
  const { dash, combat, exit } = prologuePlaces();
  if (p.x >= exit.x - PLACE_REACH) return 3;
  if (p.z >= combat.z - PLACE_REACH) return 2;
  return p.x >= dash.x - PLACE_REACH ? 1 : 0;
}

/** World position of the guaranteed drop. */
export function prologueDropPoint(): { x: number; z: number } {
  return hexToWorld(DROP_CELL.col, DROP_CELL.row);
}

/**
 * Returns the guaranteed hard-coded White (`tier: 1` Common, 0-affix, Lv 1) starter upgrade
 * dropped by the 3rd enemy kill in Zone 0 so the pickup & equip beat is always unmistakable.
 */
export function createPrologueGuaranteedWhiteDrop(nextId: number): Item {
  const id = Math.max(1, nextId | 0);
  return {
    id,
    kind: 'chest',
    base: 'utility_coat',
    name: 'Recovered Conduit Vest',
    tier: 1,
    level: 1,
    weaponClass: null,
    stats: { armor: 10, retention: 25 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: 'Standard-issue corridor rig salvaged from Zone 0 transit bay.',
    value: 18,
  };
}
