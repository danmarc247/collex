import { hexToWorld } from '../hex';
import type { Rng } from '../rng';
import { DIR4, type LevelBuilder, type Rect, r2, rectCenter } from './builder';
import { Claimed, Route, Spacing } from './scatterAdapter';
import { type Candidate, roomTargets, SCATTER, trimProps } from './scatterTuning';
import { type PropKind, Tile } from './schema';
import { PROP_RULES, type RoomStyle, type SectorParams, type SectorTheme, STACKS_SCALING } from './tuning';
import { wallOrder, wallRuns } from './wallBanks';

/** Five solid staples, one regional solid and two litter kinds. Keep breakability unchanged. */
function palette(kind: PropKind, tileset: string): PropKind {
  switch (kind) {
    case 'barrel_red':
    case 'camera_post':
    case 'telescreen':
    case 'barrel':
    case 'crate':
    case 'rubble':
      return kind;
    case 'chair':
    case 'office_chair':
    case 'cable_spool':
      return 'cable_spool';
    default:
      if (PROP_RULES[kind].breakable) return 'crate';
      if (tileset === 'ferrofluid_forge' || tileset === 'sodium_lightbox') return 'pipe';
      if (tileset === 'corroded_noir' || tileset === 'subdeck_media') return 'dumpster';
      return kind === 'scaffold' ? 'scaffold' : 'barrel';
  }
}

function point(x: number, y: number) {
  const p = hexToWorld(x, y);
  return { x: r2(p.x), z: r2(p.z) };
}

/** The same rounded world positions as LevelBuilder.toLevel, before spawns. */
export function scatter(b: LevelBuilder, tileset: string, path: number[], rng: Rng) {
  const tuning = SCATTER[tileset as keyof typeof SCATTER];
  if (!tuning) throw new Error(`Missing scatter settings for ${tileset}`);
  const claims = new Claimed();
  const spacing = new Spacing();
  const candidates: Candidate[] = [];
  const centres = b.rooms.map((room) => {
    const c = rectCenter(room);
    const p = hexToWorld(c.x, c.y);
    if (room.kind === 'start' || room.kind === 'exit')
      claims.claim(r2(p.x), r2(p.z), room.kind === 'start' ? 6 : 5);
    return p;
  });
  for (const s of b.stations) {
    const p = point(Math.floor(s.x), Math.floor(s.z));
    claims.claim(p.x, p.z, s.kind === 'merchant' ? 3.5 : 3);
  }
  const centre = (id: number) => {
    const c = centres[id];
    if (!c) throw new Error('Missing room centre');
    return c;
  };
  const routes = [new Route(path.map(centre), 2.4)];
  const main = new Set(path);
  for (const [a, c] of b.links)
    if (!main.has(a) || !main.has(c)) routes.push(new Route([centre(a), centre(c)], 1.6));
  const limits = b.rooms.map((room) => {
    let floor = 0;
    for (let y = room.y; y < room.y + room.h; y++)
      for (let x = room.x; x < room.x + room.w; x++) if (b.isFloor(x, y)) floor++;
    return { floor, solid: Math.floor(floor * tuning.solidShareCap), total: Math.floor(floor * 0.45) };
  });
  function add(kind: PropKind, x: number, y: number, rot: number, group: Candidate['group'] = 'wall') {
    kind = palette(kind, tileset);
    const { solid } = PROP_RULES[kind];
    const p = point(x, y);
    const radius = solid ? 0.7 : 0.4;
    const limit = limits[b.roomOf[b.idx(x, y)] ?? -1];
    if (limit && (limit.total <= 0 || (solid && limit.solid <= 0))) return false;
    if (
      claims.blocked(p.x, p.z, radius) ||
      spacing.blocked(p.x, p.z, solid) ||
      routes.some((route) => route.blocked(p.x, p.z, radius))
    )
      return false;
    if (!b.addProp(kind, x, y, rot)) return false;
    const prop = b.props.at(-1);
    if (!prop) throw new Error('Missing placed prop');
    if (!solid) prop.yaw = (rng.int(0, 15) * Math.PI) / 8;
    candidates.push({ prop, group });
    spacing.claim(p.x, p.z, solid);
    if (limit) {
      limit.total--;
      if (solid) limit.solid--;
    }
    return true;
  }
  function targets(id: number, walls: number) {
    const room = b.rooms[id],
      limit = limits[id];
    if (!room || !limit) throw new Error('Missing scatter room');
    return roomTargets(tuning, room.kind, limit.floor, walls);
  }
  function finish() {
    const floor = b.tiles.reduce((n, t) => n + Number(t === Tile.FLOOR), 0);
    // On large sparse layouts fill the lower budget with non-blocking litter only.
    if (floor >= 2500 && candidates.length < 300) {
      const sites: number[] = [];
      for (let i = 0; i < b.tiles.length; i++) {
        const room = b.rooms[b.roomOf[i] ?? -1];
        if (b.tiles[i] === Tile.FLOOR && !b.lane[i] && !b.occupied[i] && room && !room.anchor) sites.push(i);
      }
      for (const i of rng.shuffle(sites)) {
        if (candidates.length >= 300) break;
        add('rubble', i % b.w, Math.floor(i / b.w), 0, 'loose');
      }
    }
    const kept = trimProps(candidates, floor);
    if (kept.length === candidates.length) return;
    const survivors = new Set(kept);
    for (const { prop } of candidates)
      if (!survivors.has(prop)) {
        const i = b.idx(Math.floor(prop.x), Math.floor(prop.z));
        b.occupied[i] = 0;
        b.solid[i] = 0;
      }
    b.props.splice(0, b.props.length, ...kept);
  }
  return { add, targets, finish };
}

const TILE_FLOOR = Tile.FLOOR,
  TILE_WALL = Tile.WALL;
function countWalls4(tiles: Uint8Array, w: number, h: number, x: number, y: number, i: number): number {
  let n = 0;
  if (y > 0 && tiles[i - w] === TILE_WALL) n++;
  if (x + 1 < w && tiles[i + 1] === TILE_WALL) n++;
  if (y + 1 < h && tiles[i + w] === TILE_WALL) n++;
  if (x > 0 && tiles[i - 1] === TILE_WALL) n++;
  return n;
}

function hasWall4(tiles: Uint8Array, w: number, h: number, x: number, y: number, i: number): boolean {
  return (
    (y > 0 && tiles[i - w] === TILE_WALL) ||
    (x + 1 < w && tiles[i + 1] === TILE_WALL) ||
    (y + 1 < h && tiles[i + w] === TILE_WALL) ||
    (x > 0 && tiles[i - 1] === TILE_WALL)
  );
}

type RoomCellMode = 'any' | 'wall' | 'inner' | 'single_wall' | 'corner';

/** Free room cells (not corridor lanes) of a room, matching a 4-neighbour wall predicate. */
export function roomCellsMode(b: LevelBuilder, room: Rect, mode: RoomCellMode): [number, number][] {
  const out: [number, number][] = [];
  const w = b.w;
  const h = b.h;
  const tiles = b.tiles;
  const lane = b.lane;
  const occupied = b.occupied;
  const x0 = Math.max(0, room.x);
  const y0 = Math.max(0, room.y);
  const x1 = Math.min(w, room.x + room.w);
  const y1 = Math.min(h, room.y + room.h);
  for (let y = y0; y < y1; y++) {
    const rowOff = y * w;
    for (let x = x0; x < x1; x++) {
      const i = rowOff + x;
      if (tiles[i] !== TILE_FLOOR || lane[i] || occupied[i]) continue;
      if (mode === 'any') {
        out.push([x, y]);
      } else if (mode === 'wall') {
        if (hasWall4(tiles, w, h, x, y, i)) out.push([x, y]);
      } else if (mode === 'inner') {
        if (!hasWall4(tiles, w, h, x, y, i)) out.push([x, y]);
      } else if (mode === 'single_wall') {
        if (countWalls4(tiles, w, h, x, y, i) === 1) out.push([x, y]);
      } else {
        if (countWalls4(tiles, w, h, x, y, i) >= 2) out.push([x, y]);
      }
    }
  }
  return out;
}

export function decorate(
  b: LevelBuilder,
  rooms: (Rect & { id: number; template: unknown; style: RoomStyle })[],
  roles: { start: number },
  props: ReturnType<typeof scatter>,
  p: SectorParams,
  theme: SectorTheme,
  depth: number,
  rng: Rng,
) {
  const staging = theme === 'stacks' && depth >= STACKS_SCALING.stagingDepth;
  const stagingWeight = staging ? Math.min(0.5, 0.15 + (depth - STACKS_SCALING.stagingDepth) * 0.05) : 0;
  const plain = rooms.filter((r) => !r.template);

  // camera posts in corners
  const posts = rng.int(p.cameraPosts[0], p.cameraPosts[1]);
  let placed = 0;
  for (const room of rng.shuffle(plain.filter((r) => r.id !== roles.start))) {
    if (placed >= posts) break;
    const corners = rng.shuffle(roomCellsMode(b, room, 'corner'));
    for (const [x, y] of corners) {
      if (props.add('camera_post', x, y, b.faceAwayFromWall(x, y))) {
        placed++;
        break;
      }
    }
  }

  for (const room of plain) {
    const st = room.style;
    // clutter along the walls
    const side = roomCellsMode(b, room, 'wall');
    const targets = props.targets(room.id, side.length);
    let walls = 0;
    const runs = wallRuns(side, (x, y) => b.faceAwayFromWall(x, y));
    for (const [x, y] of wallOrder(runs, targets.walls, rng)) {
      if (walls >= targets.walls) break;
      let kind: PropKind = rng.pick(st.clutter);
      if (staging && rng.chance(stagingWeight)) kind = rng.chance(0.5) ? 'plywood_flat' : 'scaffold';
      const rot = b.faceAwayFromWall(x, y);
      if (props.add(kind, x, y, rot) || props.add('rubble', x, y, rot)) walls++;
    }
    // telescreens on walls facing the room
    if (rng.chance(theme === 'tenement' ? 0.45 : 0.3)) {
      for (const [x, y] of rng.shuffle(roomCellsMode(b, room, 'single_wall')).slice(0, 6))
        if (props.add('telescreen', x, y, b.faceAwayFromWall(x, y))) break;
    }
    // islands in big rooms so halls are not empty

    if (targets.islands) {
      const inner = rng.shuffle(roomCellsMode(b, room, 'inner'));
      const islands = targets.islands;
      let made = 0;
      for (const [x, y] of inner) {
        if (made >= islands) break;
        const kind: PropKind =
          staging && rng.chance(0.5) ? 'scaffold' : rng.pick(ISLAND_KINDS[st.zone] ?? DEFAULT_ISLAND);
        const rotation = rng.int(0, 3);
        if (!props.add(kind, x, y, rotation, 'island') && !props.add('rubble', x, y, rotation, 'island'))
          continue;
        made++;
        // grow a small cluster
        for (let k = rng.int(0, 2); k > 0; k--) {
          const [dx, dy] = rng.pick(DIR4);
          if (b.roomOf[b.idx(x + dx, y + dy)] === room.id)
            props.add(
              kind === 'pipe' ? 'pipe' : rng.pick(st.clutter),
              x + dx,
              y + dy,
              rng.int(0, 3),
              'island',
            );
        }
      }
    }
    // a few loose non-solid bits
    for (const [x, y] of rng.shuffle(roomCellsMode(b, room, 'any')).slice(0, targets.looseSpots))
      if (rng.chance(targets.looseChance))
        props.add(rng.chance(0.7) ? 'rubble' : 'cable_spool', x, y, rng.int(0, 3), 'loose');
  }

  // red barrels scattered for good measure
  let reds = b.props.filter((pr) => pr.kind === 'barrel_red').length;
  const wantRed = rng.int(4, 8);
  for (const room of rng.shuffle([...plain])) {
    if (reds >= wantRed) break;
    if (room.id === roles.start) continue;
    const cells = rng.shuffle(roomCellsMode(b, room, 'wall'));
    for (const [x, y] of cells.slice(0, 4))
      if (props.add('barrel_red', x, y, 0)) {
        reds++;
        break;
      }
  }
}

const DEFAULT_ISLAND: readonly PropKind[] = ['crate', 'barrel'];
const ISLAND_KINDS: Record<string, readonly PropKind[]> = {
  foundry: ['pipe', 'pipe', 'scaffold', 'crate', 'barrel'],
  vault: ['crate', 'locker', 'cart', 'terminal'],
  flooded: ['pipe', 'barrel', 'rubble'],
  street: ['dumpster', 'scaffold', 'crate', 'barrel'],
  alley: ['dumpster', 'barrel', 'crate'],
  tenement: ['table', 'crate', 'locker', 'cart'],
  shaft: ['crate', 'scaffold', 'pipe', 'barrel'],
};
