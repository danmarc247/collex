import { createNoise2D } from 'simplex-noise';
import type { SectorTheme } from '../../shared/worldVocab';
import { createRng, deriveSeed, type Rng } from '../core';
import { sectorTileset, TILESET_ECOLOGIES } from '../enemies';
import { openArenas } from './arenaCover';
import { LevelBuilder, rectCenter } from './builder';
import { carveCorridor, carveRoom, stampTemplateProps, stampTemplateTiles } from './generate/carve';
import {
  type GenRoom,
  hops,
  LevelGenError,
  neighbours,
  placeRooms,
  type Segment,
  sweep,
} from './generate/layout';
import { light } from './generate/lights';
import { applyLayoutParams, MAP_LAYOUTS, sectorParams } from './generate/params';
import { applyMacroTopology } from './generate/terrain';
import { topUpAreaSpawns } from './generate/topUp';
import { addCaveCover, applyLabyrinthInteriors, labyrinthActive, labyrinthRooms } from './labyrinth';
import { PlacementError, type PlacementPrecomputed, placeEnemies } from './placement';
import { placeSupportRoles } from './placement/supportRoles';
import { decorate, scatter } from './scatter';
import type { Level, Room } from './schema';
import { correctSpawnOffsets } from './spawnSafety';

/** Creates a deterministic 2D simplex noise sampler seeded from `rng`. */
export function createSimplexNoise2D(rng: Rng): (x: number, y: number) => number {
  return createNoise2D(() => rng.next());
}

/** Root seed of one sector attempt; every generation stream derives from it. */
export function sectorSeed(theme: SectorTheme, seed: number, depth: number): number {
  return deriveSeed(deriveSeed(seed, `theme:${theme}`), `depth:${depth}`);
}

/** One attempt at a sector. Pure: same theme, seed and depth give the same level. */
export function generateSector(
  theme: SectorTheme,
  seed: number,
  depth: number,
  sizeOverride?: number,
  ecologyId?: string,
): Level {
  const levelSeed = sectorSeed(theme, seed, depth);
  const rLayout = createRng(deriveSeed(levelSeed, 'layout'));
  const rDeco = createRng(deriveSeed(levelSeed, 'decoration'));
  const rSpawn = createRng(deriveSeed(levelSeed, 'spawns'));
  const rLight = createRng(deriveSeed(levelSeed, 'lights'));
  const layout = rLayout.pick(MAP_LAYOUTS);
  const baseParams = sectorParams(theme);
  const p = applyLayoutParams(
    sizeOverride !== undefined ? { ...baseParams, size: sizeOverride } : baseParams,
    layout,
  );
  const size = p.size;
  const b = new LevelBuilder(size, size);

  const { plots, links, roles } = sweep(
    size,
    rLayout,
    ecologyId && ecologyId !== 'corroded_noir' ? createRng(deriveSeed(levelSeed, 'branches')) : undefined,
  );
  const rooms = placeRooms(plots, theme, p, rLayout);

  // 3. Carve rooms, corridors, templates; then walls
  const noise = createSimplexNoise2D(rDeco);
  // An unused draw: without it the decoration of every existing seed would change.
  createSimplexNoise2D(rDeco);
  for (const room of rooms) carveRoom(b, room, noise);
  const exitRoom = rooms[roles.exit] as GenRoom;
  const segments: Segment[] = [];
  for (const [a, c] of links) {
    const wd = rLayout.int(p.corridorWidth[0], p.corridorWidth[1]);
    carveCorridor(
      b,
      rooms[a] as GenRoom,
      rooms[c] as GenRoom,
      wd,
      p,
      exitRoom,
      a === roles.exit || c === roles.exit,
      segments,
      rLayout,
    );
  }
  for (const room of rooms) if (room.template) stampTemplateTiles(b, room);
  const carved = b.tiles.slice();
  applyMacroTopology(b, layout, rooms, p.corridorSurface, theme !== 'tenement', noise, rLayout);
  // Keep the varied aprons, but never let terrain flood across the walls between plots.
  for (const plot of plots) {
    for (let y = plot.y; y < plot.y + plot.h; y++)
      for (let x = plot.x; x < plot.x + plot.w; x++) {
        if (x !== plot.x && x !== plot.x + plot.w - 1 && y !== plot.y && y !== plot.y + plot.h - 1) continue;
        const i = y * size + x;
        if (!carved[i]) {
          b.tiles[i] = 0;
          b.surface[i] = 0;
        }
      }
  }
  // Cellular cave interiors for some combat chambers (own RNG streams, see labyrinth.ts).
  let caves: number[] = [];
  if (labyrinthActive(theme, levelSeed)) {
    caves = labyrinthRooms(rooms, [roles.start, roles.exit, roles.elite], levelSeed);
    applyLabyrinthInteriors(b, rooms, caves, levelSeed, rectCenter(rooms[roles.start] as GenRoom));
  }
  b.enclose();

  // 4. Rooms in the level: generated rooms first, corridor segments after
  for (const room of rooms) {
    let kind: Room['kind'] = room.template ? 'anchor' : 'combat';
    if (room.id === roles.start) kind = 'start';
    else if (room.id === roles.exit) kind = 'exit';
    else if (room.id === roles.elite) kind = theme === 'foundry' ? 'boss' : 'elite';
    b.rooms.push({
      id: room.id,
      x: room.x,
      y: room.y,
      w: room.w,
      h: room.h,
      kind,
      zone: room.style.zone,
      anchor: !!room.template,
    });
  }
  for (const s of segments) {
    if (Math.max(s.w, s.h) < 4) continue;
    b.rooms.push({
      id: b.rooms.length,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      kind: 'corridor',
      zone: p.corridorZone,
      anchor: false,
    });
  }
  for (const [a, c] of links) b.links.push(a < c ? [a, c] : [c, a]);

  // 5. Start, exit, keep-free cells
  const sc = rectCenter(rooms[roles.start] as GenRoom);
  const ec = rectCenter(exitRoom);
  const start = { x: sc.x + 0.5, z: sc.y + 0.5 };
  const exit = { x: ec.x + 0.5, z: ec.y + 0.5 };
  b.reserve(sc.x, sc.y, 1);
  b.reserve(ec.x, ec.y, 1);
  for (const room of b.rooms) {
    const c = rectCenter(room);
    b.reserve(c.x, c.y, room.kind === 'corridor' || room.kind === 'elite' || room.kind === 'boss' ? 0 : 1);
  }
  b.stations.push({ kind: 'exit', x: exit.x, z: exit.z, rot: 0 });

  // 6. Props, lights, spawns
  const { parent } = hops(neighbours(links, rooms.length), roles.start);
  const route: number[] = [];
  for (let id = roles.exit; id >= 0; id = parent[id] ?? -1) route.push(id);
  const props = scatter(b, ecologyId ?? sectorTileset(theme, seed, depth), route.reverse(), rDeco);
  for (const room of rooms) if (room.template) stampTemplateProps(b, room, props.add);
  decorate(b, rooms, roles, props, p, theme, rDeco);
  props.finish();
  light(b, rooms, segments, p, rLight);
  try {
    const precomputed: PlacementPrecomputed = {};
    const ecology = ecologyId ? TILESET_ECOLOGIES[ecologyId] : undefined;
    placeEnemies({ b, rooms, links, roles, theme, seed, depth, rng: rSpawn, precomputed, ecology });
    topUpAreaSpawns(b, rooms, roles, theme, seed, depth, rSpawn, precomputed, ecology);
  } catch (e) {
    if (e instanceof PlacementError) throw new LevelGenError(e.message);
    throw e;
  }

  // Cover must not reroll enemies, lights or the loot stream.
  addCaveCover(b, caves, props);
  openArenas(b);
  // Arena clearance can remove a post. Reuse an existing breakable footprint.
  let needed = p.cameraPosts[0] - b.props.filter((prop) => prop.kind === 'camera_post').length;
  if (needed > 0) {
    for (const [index, prop] of b.props.entries()) {
      if (prop.kind !== 'crate') continue;
      b.props[index] = { ...prop, kind: 'camera_post' };
      if (--needed === 0) break;
    }
  }
  if (ecologyId) placeSupportRoles(b.spawns, ecologyId, levelSeed);
  const level = b.toLevel(theme, seed, depth, start, exit);
  correctSpawnOffsets(level);
  return level;
}

export { LevelGenError } from './generate/layout';
export { MAP_LAYOUTS, type MapLayout, sectorParams } from './generate/params';
export { areaSpawnTarget } from './generate/topUp';
export {
  buildPrologueCorridorLevel,
  createPrologueGuaranteedWhiteDrop,
  PROLOGUE_DEFAULT_SEED,
  PROLOGUE_ZONE_ID,
} from './prologueCorridor';
