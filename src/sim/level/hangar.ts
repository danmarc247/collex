import { LevelBuilder } from './builder';
import type { EnemyKind, Level, LevelLight, PropKind } from './schema';
import { Surface } from './schema';
import { PALETTE } from './tuning';

/**
 * Hangar-00, "The Wet Room": the Act IV stage (design bible, section 8). Hand-built, no exit.
 * An ankle-deep flooded hall, a plywood dais in the middle with a small office chair on it,
 * three floodlight stands, gantry scaffolds along the walls and twelve actors standing in a
 * ring around the chair. The player walks in from the south edge, out of their wake range.
 */
export const HANGAR = {
  w: 35,
  h: 35,
  /** Cell of the chair on the dais. */
  chair: { x: 17, y: 15 },
  /** Plywood dais (the pedestal) around the chair, in cells. */
  dais: { x: 15, y: 13, w: 5, h: 5 },
  /** Player start cell: far enough south that the ring does not wake on the first step. */
  start: { x: 17, y: 32 },
} as const;

/**
 * The twelve actors (bible: Merchant-09, the Rebel Leader, the Dying Priest, three Enforcers and
 * six nameless slum dogs) as existing enemy kinds, on a ring of 5.5 m around the chair.
 * Cell x, cell y, kind. One pack: they wake together on the cue.
 */
export const HANGAR_ACTORS: readonly [number, number, EnemyKind][] = [
  [23, 15, 'enforcer'],
  [22, 18, 'standin'],
  [20, 20, 'standin'],
  [17, 21, 'runner'], // Merchant-09
  [14, 20, 'standin'],
  [12, 18, 'standin'],
  [11, 15, 'enforcer'],
  [12, 12, 'standin'],
  [14, 10, 'heretic'], // the Dying Priest
  [17, 9, 'heretic'], // the Rebel Leader
  [20, 10, 'standin'],
  [22, 12, 'enforcer'],
];

/** kind, cell x, cell y, quarter turns. */
const PROPS: [PropKind, number, number, number][] = [
  ['office_chair', HANGAR.chair.x, HANGAR.chair.y, 0],
  // the three floodlights of "Roll the tape!"
  ['floodlight_stand', 9, 7, 1],
  ['floodlight_stand', 25, 7, 3],
  ['floodlight_stand', 25, 24, 3],
  // gantries hanging over the north wall and the flanks
  ['scaffold', 4, 2, 0],
  ['scaffold', 5, 2, 0],
  ['scaffold', 6, 2, 0],
  ['scaffold', 28, 2, 0],
  ['scaffold', 29, 2, 0],
  ['scaffold', 30, 2, 0],
  ['scaffold', 2, 11, 1],
  ['scaffold', 2, 12, 1],
  ['scaffold', 32, 11, 3],
  ['scaffold', 32, 12, 3],
  // plywood flats painted to look like concrete
  ['plywood_flat', 1, 17, 1],
  ['plywood_flat', 1, 18, 1],
  ['plywood_flat', 1, 19, 1],
  ['plywood_flat', 1, 20, 1],
  ['plywood_flat', 33, 17, 3],
  ['plywood_flat', 33, 18, 3],
  ['plywood_flat', 33, 19, 3],
  ['plywood_flat', 33, 20, 3],
  ['plywood_flat', 11, 1, 0],
  ['plywood_flat', 12, 1, 0],
  ['plywood_flat', 22, 1, 0],
  ['plywood_flat', 23, 1, 0],
  ['telescreen', 17, 1, 0],
  ['camera_post', 3, 31, 1],
  ['camera_post', 31, 31, 3],
  ['barrel', 5, 26, 0],
  ['barrel_red', 6, 27, 0],
  ['barrel', 29, 27, 0],
  ['crate', 28, 5, 0],
  ['crate', 29, 5, 1],
];

const LIGHTS: LevelLight[] = [
  // the key: a sodium lamp straight over the chair
  {
    kind: 'sodium',
    x: 17.5,
    y: 3.4,
    z: 15.5,
    color: PALETTE.sodium,
    intensity: 12,
    radius: 9,
    flicker: 'steady',
    rot: 0,
  },
  // three floodlights
  {
    kind: 'flood',
    x: 10.5,
    y: 3.4,
    z: 8.5,
    color: PALETTE.coldWhite,
    intensity: 12,
    radius: 10,
    flicker: 'steady',
    rot: 0,
  },
  {
    kind: 'flood',
    x: 24.5,
    y: 3.4,
    z: 8.5,
    color: PALETTE.coldWhite,
    intensity: 12,
    radius: 10,
    flicker: 'buzz',
    rot: 0,
  },
  {
    kind: 'flood',
    x: 24.5,
    y: 3.4,
    z: 23.5,
    color: PALETTE.coldWhite,
    intensity: 12,
    radius: 10,
    flicker: 'steady',
    rot: 0,
  },
  // neon slurry dripping from the gantries
  {
    kind: 'sign',
    x: 17.5,
    y: 2.6,
    z: 1.9,
    color: PALETTE.magenta,
    intensity: 7,
    radius: 7,
    flicker: 'pulse',
    rot: 0,
  },
  {
    kind: 'sign',
    x: 5.5,
    y: 2.6,
    z: 2.9,
    color: PALETTE.cyan,
    intensity: 6,
    radius: 7,
    flicker: 'buzz',
    rot: 0,
  },
  {
    kind: 'sign',
    x: 29.5,
    y: 2.6,
    z: 2.9,
    color: PALETTE.ultraviolet,
    intensity: 6,
    radius: 7,
    flicker: 'steady',
    rot: 0,
  },
  {
    kind: 'tube',
    x: 6.5,
    y: 3,
    z: 20.5,
    color: PALETTE.coldWhite,
    intensity: 6,
    radius: 7,
    flicker: 'dying',
    rot: 1,
  },
  {
    kind: 'emergency',
    x: 3.5,
    y: 2.8,
    z: 30.5,
    color: PALETTE.crimson,
    intensity: 6,
    radius: 6,
    flicker: 'strobe',
    rot: 0,
  },
  {
    kind: 'emergency',
    x: 31.5,
    y: 2.8,
    z: 30.5,
    color: PALETTE.crimson,
    intensity: 6,
    radius: 6,
    flicker: 'steady',
    rot: 0,
  },
];

export function buildHangar(seed: number): Level {
  const { w, h } = HANGAR;
  const b = new LevelBuilder(w, h);
  b.fillRect({ x: 1, y: 1, w: w - 2, h: h - 2 }, Surface.FLOODED);
  b.fillRect(HANGAR.dais, Surface.PLYWOOD);
  b.enclose();
  for (const [kind, x, y, rot] of PROPS) b.addProp(kind, x, y, rot, { force: true });
  b.lights.push(...LIGHTS.map((l) => ({ ...l })));
  b.rooms.push({ id: 0, x: 1, y: 1, w: w - 2, h: h - 2, kind: 'combat', zone: 'flooded', anchor: true });
  for (const [x, y, kind] of HANGAR_ACTORS)
    b.spawns.push({ kind, x: x + 0.5, z: y + 0.5, pack: 0, room: 0, elite: false });
  const start = { x: HANGAR.start.x + 0.5, z: HANGAR.start.y + 0.5 };
  return b.toLevel('hangar', seed | 0, 0, start, { ...start });
}
