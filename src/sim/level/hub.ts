import { LevelBuilder } from './builder';
import type { Level, LevelLight, Room, StationKind } from './schema';
import { Surface, Tile } from './schema';
import { PROP_CHARS } from './templates';
import type { PaletteName } from './tuning';
import { PALETTE } from './tuning';

/**
 * Greenroom-04, the hub. Hand-built: a fluorescent breakroom (north-west), the locker room
 * (south-west), the cue hall (south, middle) and the loading dock (east, concrete).
 *
 * Legend: '#' wall, '.' floor, '~' wet floor (flooded), '@' start; props as in templates.ts;
 * stations: 1 merchant, 2 gaffer, 3 supervisor, 4 vending, 5 proptable, 6 dubbing, 7 gate.
 */
export const HUB_MAP: readonly string[] = [
  '########################################',
  '#vvvv....4...T..pp..T..#pp.....sss...pp#',
  '#......................#...............#',
  '#..htth.....htth.......#..cc.......k...#',
  '#..htth.....htth....1..#..cc...........#',
  '#.....~~...............#...............#',
  '#p.....~~..............................#',
  '#p.........B...........................#',
  '#p.........3..........................7#',
  '#......................#...............#',
  '#..htth.....htth.......#..f.........f..#',
  '#..htth.....htth.......#...............#',
  '#......................#.......2.......#',
  '#a.....T......m........#..bb...ccc..bb.#',
  '####...###########...###...............#',
  '#LLL...LLLLL#.p.p....p.#..........~~...#',
  '#...........#..........#..s.........f..#',
  '#..O.....O..#.....@....#...............#',
  '#..t.....t..#..........#....ccc........#',
  '#..O.....O..#..........#....ccc...d....#',
  '#............t5t.......#...............#',
  '#......................#...............#',
  '#..O.....O.............#...............#',
  '#..t.....t..#..........#....s....s.....#',
  '#..O.....O..#..................6m......#',
  '#...........#..........................#',
  '#...........#..........................#',
  '#LLL..T..LLL#p.p.p.....#...ppp..p..pp..#',
  '#LLLLLLLLLLL#..........#a.....a.......a#',
  '########################################',
];

const STATION_CHARS: Record<string, StationKind> = {
  '1': 'merchant',
  '2': 'gaffer',
  '3': 'supervisor',
  '4': 'vending',
  '5': 'proptable',
  '6': 'dubbing',
  '7': 'gate',
};

/** Facing per station, quarter turns about y; rot 0 faces +z (south), 1 +x, 2 -z, 3 -x. */
const STATION_ROT: Record<string, number> = {
  merchant: 3,
  gaffer: 2,
  supervisor: 0,
  vending: 0,
  proptable: 0,
  dubbing: 0,
  gate: 3,
};

const HUB_ROOMS: Omit<Room, 'id'>[] = [
  { x: 13, y: 15, w: 10, h: 14, kind: 'start', zone: 'breakroom', anchor: true },
  { x: 1, y: 1, w: 22, h: 13, kind: 'vendor', zone: 'breakroom', anchor: true },
  { x: 24, y: 1, w: 15, h: 28, kind: 'vendor', zone: 'breakroom', anchor: true },
  { x: 1, y: 15, w: 11, h: 14, kind: 'vendor', zone: 'breakroom', anchor: true },
];
const HUB_LINKS: [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
];

type L = [LevelLight['kind'], number, number, PaletteName, LevelLight['flicker'], number?];
/** kind, cell x, cell y, colour, flicker, rot. Mostly cold tubes; a few coloured signs. */
const HUB_LIGHTS: L[] = [
  ['tube', 5, 4, 'coldWhite', 'steady', 0],
  ['tube', 13, 4, 'coldWhite', 'buzz', 0],
  ['tube', 5, 11, 'coldWhite', 'steady', 0],
  ['tube', 13, 11, 'coldWhite', 'dying', 0],
  ['tube', 19, 8, 'coldWhite', 'steady', 1],
  ['sign', 9, 2, 'magenta', 'steady', 0],
  ['sign', 1, 13, 'cyan', 'buzz', 0],
  ['tube', 6, 17, 'coldWhite', 'buzz', 0],
  ['tube', 6, 24, 'coldWhite', 'steady', 0],
  ['tube', 17, 18, 'coldWhite', 'steady', 1],
  ['tube', 17, 24, 'coldWhite', 'buzz', 1],
  ['crt', 15, 25, 'cyan', 'pulse', 0],
  ['flood', 26, 10, 'coldWhite', 'steady', 0],
  ['flood', 36, 10, 'sodium', 'steady', 0],
  ['tube', 31, 4, 'coldWhite', 'steady', 0],
  ['tube', 31, 21, 'coldWhite', 'buzz', 0],
  ['sign', 37, 8, 'crimson', 'pulse', 3],
  ['sign', 34, 26, 'ultraviolet', 'steady', 0],
  ['emergency', 25, 27, 'crimson', 'steady', 0],
];

const LIGHT_LOOK: Record<LevelLight['kind'], { y: number; intensity: number; radius: number }> = {
  tube: { y: 3.0, intensity: 7, radius: 7 },
  sign: { y: 2.5, intensity: 6, radius: 6 },
  flood: { y: 3.4, intensity: 12, radius: 10 },
  crt: { y: 2.3, intensity: 5, radius: 5 },
  sodium: { y: 3.3, intensity: 11, radius: 9 },
  barrel_fire: { y: 2.3, intensity: 8, radius: 6 },
  emergency: { y: 2.8, intensity: 6, radius: 6 },
};

export function buildHub(seed: number): Level {
  const h = HUB_MAP.length;
  const w = (HUB_MAP[0] as string).length;
  const b = new LevelBuilder(w, h);
  let start = { x: 0, z: 0 };
  const props: [string, number, number][] = [];
  HUB_MAP.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? '#';
      if (ch === '#') {
        b.setWall(x, y);
        continue;
      }
      const dock = x >= 24;
      b.setFloor(x, y, ch === '~' ? Surface.FLOODED : dock ? Surface.CONCRETE : Surface.LINOLEUM);
      if (ch === '@') start = { x: x + 0.5, z: y + 0.5 };
      const st = STATION_CHARS[ch];
      if (st) b.stations.push({ kind: st, x: x + 0.5, z: y + 0.5, rot: STATION_ROT[st] ?? 0 });
      if (PROP_CHARS[ch]) props.push([ch, x, y]);
    }
  });
  for (const [ch, x, y] of props) {
    const kind = PROP_CHARS[ch];
    if (kind) b.addProp(kind, x, y, b.faceAwayFromWall(x, y), { force: true });
  }
  HUB_ROOMS.forEach((r, id) => {
    b.rooms.push({ id, ...r });
  });
  b.links.push(...HUB_LINKS);
  for (const [kind, x, y, color, flicker, rot] of HUB_LIGHTS) {
    const look = LIGHT_LOOK[kind];
    b.lights.push({
      kind,
      x: x + 0.5,
      y: look.y,
      z: y + 0.5,
      color: PALETTE[color],
      intensity: look.intensity,
      radius: look.radius,
      flicker,
      rot: rot ?? 0,
    });
  }
  // sanity: every row has the same width and the border is wall
  if (HUB_MAP.some((row) => row.length !== w) || b.tiles[0] !== Tile.WALL)
    throw new Error('hub map is malformed');
  return b.toLevel('hub', seed | 0, 0, start, start);
}
