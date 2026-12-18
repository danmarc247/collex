import { LevelBuilder } from './builder';
import type { Level, LevelLight, PropKind } from './schema';
import { Surface } from './schema';
import { PALETTE } from './tuning';

/** The reference scene: a 24 x 24 asphalt arena for look checks. Hand-built, no spawns. */
const SIZE = 24;

const PROPS: [PropKind, number, number, number][] = [
  ['crate', 6, 7, 0],
  ['crate', 7, 7, 1],
  ['barrel', 16, 6, 0],
  ['barrel_red', 17, 7, 0],
  ['telescreen', 12, 1, 0],
  ['plywood_flat', 2, 15, 1],
  ['plywood_flat', 2, 16, 1],
  ['floodlight_stand', 19, 18, 3],
  ['camera_post', 21, 2, 3],
];

const LIGHTS: LevelLight[] = [
  {
    kind: 'sodium',
    x: 12,
    y: 3.4,
    z: 12,
    color: PALETTE.sodium,
    intensity: 13,
    radius: 10,
    flicker: 'steady',
    rot: 0,
  },
  {
    kind: 'sign',
    x: 12.5,
    y: 2.6,
    z: 1.85,
    color: PALETTE.magenta,
    intensity: 7,
    radius: 7,
    flicker: 'buzz',
    rot: 0,
  },
  {
    kind: 'tube',
    x: 4.5,
    y: 3,
    z: 6.5,
    color: PALETTE.coldWhite,
    intensity: 7,
    radius: 7,
    flicker: 'dying',
    rot: 1,
  },
  {
    kind: 'crt',
    x: 19.5,
    y: 2.3,
    z: 7.5,
    color: PALETTE.cyan,
    intensity: 6,
    radius: 6,
    flicker: 'pulse',
    rot: 0,
  },
  {
    kind: 'emergency',
    x: 5.5,
    y: 2.8,
    z: 19.5,
    color: PALETTE.crimson,
    intensity: 7,
    radius: 7,
    flicker: 'strobe',
    rot: 0,
  },
  {
    kind: 'sign',
    x: 18.5,
    y: 2.5,
    z: 20.5,
    color: PALETTE.ultraviolet,
    intensity: 6,
    radius: 6,
    flicker: 'steady',
    rot: 0,
  },
];

export function buildReference(seed: number): Level {
  const b = new LevelBuilder(SIZE, SIZE);
  b.fillRect({ x: 1, y: 1, w: SIZE - 2, h: SIZE - 2 }, Surface.ASPHALT);
  b.enclose();
  for (const [kind, x, y, rot] of PROPS) b.addProp(kind, x, y, rot, { force: true });
  b.lights.push(...LIGHTS.map((l) => ({ ...l })));
  b.rooms.push({ id: 0, x: 1, y: 1, w: SIZE - 2, h: SIZE - 2, kind: 'start', zone: 'street', anchor: true });
  const c = { x: SIZE / 2, z: SIZE / 2 };
  return b.toLevel('reference', seed | 0, 0, c, { ...c });
}
