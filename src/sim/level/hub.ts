import { LevelBuilder } from './builder';
import type { HubDef, HubStationKind } from './hubs';
import { hubDefForDepth } from './hubs';
import type { Level, LevelLight } from './schema';
import { Tile } from './schema';
import { PROP_CHARS, SURFACE_CHARS } from './templates';
import type { SurfaceId } from './tuning';
import { PALETTE } from './tuning';

const STATION_CHARS: Record<string, HubStationKind> = {
  '1': 'merchant',
  '2': 'gaffer',
  '3': 'supervisor',
  '4': 'vending',
  '5': 'proptable',
  '6': 'dubbing',
  '7': 'gate',
};

const LIGHT_LOOK: Record<LevelLight['kind'], { y: number; intensity: number; radius: number }> = {
  tube: { y: 3.0, intensity: 7, radius: 7 },
  sign: { y: 2.5, intensity: 6, radius: 6 },
  flood: { y: 3.4, intensity: 12, radius: 10 },
  crt: { y: 2.3, intensity: 5, radius: 5 },
  sodium: { y: 3.3, intensity: 11, radius: 9 },
  barrel_fire: { y: 2.3, intensity: 8, radius: 6 },
  emergency: { y: 2.8, intensity: 6, radius: 6 },
};

function surfaceAt(def: HubDef, ch: string, x: number, y: number): SurfaceId {
  const fromChar = SURFACE_CHARS[ch];
  if (fromChar !== undefined) return fromChar;
  if (def.floor.regions) {
    for (const reg of def.floor.regions) {
      if (x >= reg.x && x < reg.x + reg.w && y >= reg.y && y < reg.y + reg.h) {
        return reg.surface;
      }
    }
  }
  return def.floor.default;
}

/**
 * Builds the fixed Outpost hub level for the given installment depth (`|depth| mod 5`).
 * The seed is recorded on the level for schema parity but never alters the layout.
 */
export function buildHub(seed: number, depth = 0): Level {
  const normalizedDepth = Math.abs(depth | 0);
  const def = hubDefForDepth(normalizedDepth);
  const h = def.map.length;
  const w = (def.map[0] as string).length;
  const b = new LevelBuilder(w, h);
  let start = { x: 0, z: 0 };
  const props: [string, number, number][] = [];

  def.map.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? '#';
      if (ch === '#') {
        b.setWall(x, y);
        continue;
      }
      b.setFloor(x, y, surfaceAt(def, ch, x, y));
      if (ch === '@') start = { x: x + 0.5, z: y + 0.5 };
      const st = STATION_CHARS[ch];
      if (st) b.stations.push({ kind: st, x: x + 0.5, z: y + 0.5, rot: def.stationRot[st] });
      if (PROP_CHARS[ch]) props.push([ch, x, y]);
    }
  });

  for (const [ch, x, y] of props) {
    const kind = PROP_CHARS[ch];
    if (kind) b.addProp(kind, x, y, b.faceAwayFromWall(x, y), { force: true });
  }

  def.rooms.forEach((r, id) => {
    b.rooms.push({ id, ...r });
  });
  for (const [a, c] of def.links) b.links.push([a, c]);

  for (const [kind, x, y, color, flicker, rot] of def.lights) {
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

  if (def.map.some((row) => row.length !== w) || b.tiles[0] !== Tile.WALL) {
    throw new Error(`hub map ${def.id} is malformed`);
  }
  return b.toLevel('hub', seed | 0, normalizedDepth, start, start);
}
