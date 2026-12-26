import type { EnemyKind } from '../../shared/worldVocab';
import { HEX_ROW, hexToWorld, worldToHex } from '../core';
import { LevelBuilder } from './builder';
import type { Level, LevelLight, PropKind } from './schema';
import { Surface } from './schema';
import { PALETTE, type PaletteName } from './tuning';

/**
 * The stage of the finale, `wet_room_finale` (OpenSpec change act4-finale): one round, flooded chamber
 * with the command chair in the middle. Hand-built, so the seed changes nothing. It has no
 * spawns, and its gate is the one the player came through: the finale wakes its own enemies and opens it.
 */
const SIZE = 38;
const CENTRE = 18;
export const CHAMBER_RADIUS = 15;
/** The dry walkway along the wall starts here. */
const WALKWAY_RADIUS = 13.2;
/** The dry plate under the chair. */
const PLATE_RADIUS = 2.4;
const PEDESTAL_RADIUS = 0.9;
const START_DISTANCE = 12;
const RING_RADIUS = 9;

/** Where Anselm Tern sits, in world metres. */
export const FINALE_CHAIR: Readonly<{ x: number; z: number }> = Object.freeze(hexToWorld(CENTRE, CENTRE));

export interface OperativeStation {
  readonly kind: EnemyKind;
  readonly x: number;
  readonly z: number;
}

/** The 12 places of the operatives: every 30 degrees from south, mixed so that no side is easier. */
export function finaleOperativeStations(): OperativeStation[] {
  const kinds: readonly EnemyKind[] = ['standin', 'enforcer', 'heretic', 'enforcer'];
  return Array.from({ length: 12 }, (_, k) => {
    const a = (k * Math.PI) / 6;
    return {
      kind: kinds[k % kinds.length] as EnemyKind,
      x: FINALE_CHAIR.x + RING_RADIUS * Math.sin(a),
      z: FINALE_CHAIR.z + RING_RADIUS * Math.cos(a),
    };
  });
}

/** Props by angle (degrees from south, counter-clockwise seen from above) on the dry walkway. */
const WALL_PROPS: readonly [PropKind, number][] = [
  ['floodlight_stand', 60],
  ['floodlight_stand', 180],
  ['floodlight_stand', 300],
  ['terminal', 100],
  ['ac_unit', 125],
  ['camera_post', 150],
  ['camera_post', 210],
  ['ac_unit', 235],
  ['barrel', 255],
  ['terminal', 260],
];

/** Lights: kind, angle, distance from the chair, colour, height, intensity, radius. */
const LIGHTS: readonly [LevelLight['kind'], number, number, PaletteName, number, number, number][] = [
  // Inside the ring the lamps hang: a post there would stand in the fight, and one on the chair.
  ['tube', 0, 0, 'sodium', 4.2, 15, 11],
  ['flood', 60, 15, 'coldWhite', 4, 12, 11],
  ['flood', 180, 15, 'coldWhite', 4, 12, 11],
  ['flood', 300, 15, 'coldWhite', 4, 12, 11],
  // The player comes in from the south, and the fight goes all the way round the chair.
  ['tube', 0, 13, 'coldWhite', 4, 14, 11],
  ['tube', 120, 10, 'coldWhite', 4, 10, 10],
  ['tube', 240, 10, 'coldWhite', 4, 10, 10],
  ['tube', 120, 17, 'cyan', 3, 6, 7],
  ['tube', 240, 17, 'cyan', 3, 6, 7],
  ['emergency', 0, 17, 'crimson', 2.8, 6, 7],
];

export function buildWetRoomFinale(seed: number): Level {
  const b = new LevelBuilder(SIZE, SIZE);
  const at = (degrees: number, distance: number) => {
    const a = (degrees * Math.PI) / 180;
    return worldToHex(FINALE_CHAIR.x + distance * Math.sin(a), FINALE_CHAIR.z + distance * Math.cos(a));
  };

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const c = hexToWorld(col, row);
      const d = Math.hypot(c.x - FINALE_CHAIR.x, c.z - FINALE_CHAIR.z);
      if (d > CHAMBER_RADIUS) continue;
      const dry = d <= PLATE_RADIUS || d >= WALKWAY_RADIUS;
      b.setFloor(col, row, dry ? Surface.GRATE : Surface.FLOODED);
    }
  }
  b.enclose();

  const startRow = CENTRE + Math.round(START_DISTANCE / HEX_ROW);
  b.reserve(CENTRE, startRow, 2);
  b.addProp('office_chair', CENTRE, CENTRE, 0);
  for (const chair of b.props) chair.breakable = false;
  for (const [kind, angle] of WALL_PROPS) {
    const c = at(angle, 14);
    b.addProp(kind, c.col, c.row, Math.round(angle / 90 + 2));
  }
  for (const [kind, angle, distance, color, y, intensity, radius] of LIGHTS) {
    const c = at(angle, Math.min(distance, 14));
    b.lights.push({
      kind,
      x: c.col + 0.5,
      y,
      z: c.row + 0.5,
      color: PALETTE[color],
      intensity,
      radius,
      flicker: kind === 'emergency' ? 'pulse' : 'steady',
      rot: Math.round(angle / 90) & 3,
    });
  }

  const inset = CENTRE - 10;
  b.rooms.push(
    { id: 0, x: CENTRE - 3, y: startRow - 2, w: 6, h: 4, kind: 'start', zone: 'street', anchor: true },
    { id: 1, x: inset, y: inset, w: 20, h: 20, kind: 'boss', zone: 'street', anchor: true },
  );
  b.rooms.push({
    id: 2,
    x: CENTRE - 2,
    y: startRow - 2,
    w: 4,
    h: 4,
    kind: 'exit',
    zone: 'street',
    anchor: true,
  });
  b.links.push([0, 1], [1, 2]);

  const start = { x: CENTRE + 0.5, z: startRow + 0.5 };
  b.stations.push({ kind: 'exit', ...start, rot: 0 });
  const level = b.toLevel('stacks', seed | 0, 0, start, { ...start });
  level.zoneId = 'wet_room_finale';
  level.tilesetId = 'wet_room_finale';
  level.obstacles = [{ ...FINALE_CHAIR, radius: PEDESTAL_RADIUS }];
  return level;
}
