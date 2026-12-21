import { hexToWorld } from '../hex';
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

/** Fixed cell in the Encounter Bay where the guaranteed drop appears. */
const DROP_CELL = { col: 31, row: 8 } as const;

const GRID_W = 45;
const GRID_H = 16;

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
 * Builds the dedicated Zone 0 (Prologue Corridor) map: a compact west-to-east `corroded_noir`
 * (`theme: 'tenement'`, `depth: 0`) corridor with generous spacing across all four tutorial beats:
 *  1. West Spawn Bay (Move beat — clear runway ahead)
 *  2. Mid-West Threshold (Dash beat — grated threshold landmark & alcove rhythm)
 *  3. Encounter Bay (Combat beat — exactly 3 non-elite Lv 1 enemies, spaced cleanly)
 *  4. East Transit Bay (Guaranteed White loot pickup & equip -> Exit Gate to Outpost-04 Hub)
 */
export function buildPrologueCorridorLevel(seed = PROLOGUE_DEFAULT_SEED): Level {
  const b = new LevelBuilder(GRID_W, GRID_H);

  // 1. Carve the four west-to-east beats with subtle corridor alcoves for visual rhythm.
  // Room 0: West Spawn Bay (cols 2..9, rows 4..11)
  fillSurface(b, 2, 4, 8, 8, Surface.CONCRETE);
  fillSurface(b, 3, 6, 7, 4, Surface.ASPHALT);

  // Room 1: Mid-West Threshold / Move & Dash Corridor (cols 10..23, rows 5..10)
  fillSurface(b, 10, 5, 14, 6, Surface.CONCRETE);
  fillSurface(b, 10, 6, 14, 4, Surface.ASPHALT);
  // Subtle north & south lighting/prop alcoves along the corridor walls
  fillSurface(b, 13, 4, 3, 1, Surface.CONCRETE);
  fillSurface(b, 13, 11, 3, 1, Surface.CONCRETE);
  fillSurface(b, 19, 4, 3, 1, Surface.CONCRETE);
  fillSurface(b, 19, 11, 3, 1, Surface.CONCRETE);
  // Visual grate threshold marking the Dash beat (~13 m east of spawn)
  fillSurface(b, 16, 5, 2, 6, Surface.GRATE);

  // Room 2: Encounter Bay (cols 24..33, rows 3..12)
  fillSurface(b, 24, 3, 10, 10, Surface.CONCRETE);
  fillSurface(b, 26, 5, 6, 6, Surface.LINOLEUM);
  fillSurface(b, 25, 3, 8, 1, Surface.GRATE);
  fillSurface(b, 25, 12, 8, 1, Surface.GRATE);

  // Room 3: East Transit Bay (cols 34..42, rows 4..11, doorway neck at cols 34..35)
  fillSurface(b, 34, 5, 2, 6, Surface.ASPHALT);
  fillSurface(b, 36, 4, 7, 8, Surface.CONCRETE);
  fillSurface(b, 37, 5, 5, 6, Surface.LINOLEUM);

  // Seal all playable floor edges with crisp hex walls.
  b.enclose();

  // 2. Register logical rooms & linear links (Room 2 -> Room 3 satisfies exit-guard linkage).
  b.rooms.push(
    { id: 0, x: 2, y: 4, w: 8, h: 8, kind: 'start', zone: 'tenement', anchor: true },
    { id: 1, x: 10, y: 5, w: 14, h: 6, kind: 'corridor', zone: 'tenement', anchor: false },
    { id: 2, x: 24, y: 3, w: 10, h: 10, kind: 'elite', zone: 'tenement', anchor: true },
    { id: 3, x: 34, y: 4, w: 9, h: 8, kind: 'exit', zone: 'tenement', anchor: true },
  );
  b.links.push([0, 1], [1, 2], [2, 3]);

  // Mark the central corridor lane (rows 6..9) and key pads as keep-free so props never block traversal.
  for (let x = 2; x <= 42; x++) {
    for (let y = 6; y <= 9; y++) {
      b.lane[b.idx(x, y)] = 1;
    }
  }

  // 3. Start (west) and Exit Gate (east, ~38.7 m east of start).
  const startCell = { x: 4, y: 7 };
  const exitCell = { x: 40, y: 7 };
  b.reserve(startCell.x, startCell.y, 2);
  b.reserve(exitCell.x, exitCell.y, 2);
  b.stations.push({ kind: 'exit', x: exitCell.x + 0.5, z: exitCell.y + 0.5, rot: 3 });

  // 4. Exactly 3 non-elite, non-boss Lv 1 enemies in the Encounter Bay (~24.7–27.9 m east of spawn).
  const enemySpawns: readonly { kind: 'drone' | 'standin'; x: number; y: number; species: string }[] = [
    { kind: 'drone', x: 27, y: 7, species: 'Noir_drifter' },
    { kind: 'standin', x: 30, y: 5, species: 'Noir_standin' },
    { kind: 'drone', x: 30, y: 10, species: 'Noir_drifter' },
  ];
  for (const s of enemySpawns) {
    b.reserve(s.x, s.y, 1);
    b.spawns.push({
      kind: s.kind,
      x: s.x + 0.5,
      z: s.y + 0.5,
      pack: 1,
      room: 2,
      elite: false,
      species: s.species,
    });
  }

  // 5. Smashable interior props tucked neatly along wall edges & alcoves (never blocking center lane).
  const edgeProps: readonly [PropKind, number, number][] = [
    // West Spawn Bay edges
    ['crate', 3, 4],
    ['telescreen', 7, 4],
    ['chair', 3, 11],
    ['table', 7, 11],
    // Corridor alcoves
    ['crate', 14, 4],
    ['telescreen', 20, 4],
    ['chair', 14, 11],
    ['crate', 20, 11],
    // Encounter Bay perimeter
    ['crate', 25, 3],
    ['table', 31, 3],
    ['chair', 26, 12],
    ['telescreen', 31, 12],
    // East Transit Bay perimeter
    ['crate', 37, 4],
    ['telescreen', 41, 4],
    ['chair', 38, 11],
  ];
  for (const [kind, cx, cy] of edgeProps) {
    b.addProp(kind, cx, cy, b.faceAwayFromWall(cx, cy));
  }

  // 6. Atmospheric sodium & cyan corridor lighting pools marking each beat zone.
  // Beat 1: West Spawn Bay
  addLight(b, 'sodium', 4, 7, 'sodium', 'steady', 0);
  addLight(b, 'tube', 9, 5, 'cyan', 'steady', 0);
  addLight(b, 'tube', 9, 10, 'cyan', 'steady', 2);
  // Beat 2: Mid-West Threshold (Move -> Dash)
  addLight(b, 'tube', 14, 4, 'cyan', 'buzz', 0);
  addLight(b, 'sodium', 17, 7, 'sodium', 'steady', 0);
  addLight(b, 'tube', 20, 11, 'cyan', 'steady', 2);
  // Beat 3: Encounter Bay
  addLight(b, 'flood', 28, 7, 'sodium', 'steady', 0);
  addLight(b, 'tube', 25, 4, 'cyan', 'steady', 0);
  addLight(b, 'tube', 32, 11, 'cyan', 'buzz', 2);
  // Beat 4: East Transit Bay & Exit Gate
  addLight(b, 'sodium', 37, 5, 'sodium', 'steady', 0);
  addLight(b, 'sodium', 37, 10, 'sodium', 'steady', 2);
  addLight(b, 'sign', 40, 7, 'cyan', 'pulse', 3);

  const level = b.toLevel(
    'tenement',
    seed | 0,
    0,
    { x: startCell.x + 0.5, z: startCell.y + 0.5 },
    { x: exitCell.x + 0.5, z: exitCell.y + 0.5 },
  );
  level.zoneId = PROLOGUE_ZONE_ID;
  return level;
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
