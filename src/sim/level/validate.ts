import { SUPPORT_ROLES } from '../../shared/supportRoles';
import { HEX_DIRS, worldToHex } from '../core';
import type { Level } from './schema';
import {
  ENEMY_KINDS,
  FLICKERS,
  GENERATOR_VERSION,
  LevelSchema,
  LIGHT_KINDS,
  PROP_KINDS,
  ROOM_KINDS,
  STATION_KINDS,
  Surface,
  THEMES,
  Tile,
  ZONES,
} from './schema';
import { MAX_LIGHTS, MAX_SPAWNS, SPAWN_CLEAR_RADIUS } from './tuning';

const SECTORS = new Set(['tenement', 'foundry', 'stacks']);
const THEME_SET = new Set<string>(THEMES);
const ROOM_KIND_SET = new Set<string>(ROOM_KINDS);
const ZONE_SET = new Set<string>(ZONES);
const PROP_KIND_SET = new Set<string>(PROP_KINDS);
const LITTER_KIND_SET = new Set<string>(['rubble', 'cable_spool', 'chair', 'office_chair']);
const LIGHT_KIND_SET = new Set<string>(LIGHT_KINDS);
const FLICKER_SET = new Set<string>(FLICKERS);
const ENEMY_KIND_SET = new Set<string>(ENEMY_KINDS);
const SUPPORT_ROLE_SET = new Set<string>(SUPPORT_ROLES);
const STATION_KIND_SET = new Set<string>(STATION_KINDS);
const TWO_PI = 2 * Math.PI;

const TILE_VOID = Tile.VOID;
const TILE_FLOOR = Tile.FLOOR;
const SURF_NONE = Surface.NONE;
const EVEN_DIRS = HEX_DIRS[0] as readonly (readonly [number, number])[];
const ODD_DIRS = HEX_DIRS[1] as readonly (readonly [number, number])[];

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isFin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBoundedInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && (v | 0) === v && v >= min && v <= max;

function isBoundedIntArray(v: unknown, max: number): v is number[] {
  if (!Array.isArray(v)) return false;
  for (let i = 0; i < v.length; i++) {
    const x = v[i];
    if (typeof x !== 'number' || (x | 0) !== x || x < 0 || x > max) return false;
  }
  return true;
}

function isPoint(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const p = v as Record<string, unknown>;
  return isFin(p.x) && isFin(p.z);
}

/**
 * Zero-clone schema check enforcing every constraint of `LevelSchema`.
 * Returns `true` only when `LevelSchema.safeParse(value)` is guaranteed to succeed.
 */
export function matchesLevelSchema(value: unknown): value is Level {
  if (typeof value !== 'object' || value === null) return false;
  const l = value as Record<string, unknown>;
  if (l.v !== 1 && l.v !== GENERATOR_VERSION) return false;
  if (typeof l.theme !== 'string' || !THEME_SET.has(l.theme)) return false;
  if (!isInt(l.seed)) return false;
  if (!isInt(l.depth) || l.depth < 0) return false;
  if (!isBoundedInt(l.w, 8, 320) || !isBoundedInt(l.h, 8, 320)) return false;
  if (!isBoundedIntArray(l.tiles, 2) || !isBoundedIntArray(l.surface, 6)) return false;
  if (!isPoint(l.start) || !isPoint(l.exit)) return false;
  if (l.tilesetId !== undefined && typeof l.tilesetId !== 'string') return false;
  if (l.zoneId !== undefined && typeof l.zoneId !== 'string') return false;

  if (!Array.isArray(l.rooms)) return false;
  for (let i = 0; i < l.rooms.length; i++) {
    const r = l.rooms[i] as Record<string, unknown> | null;
    if (typeof r !== 'object' || r === null) return false;
    if (!isInt(r.id) || !isInt(r.x) || !isInt(r.y) || !isInt(r.w) || r.w <= 0 || !isInt(r.h) || r.h <= 0)
      return false;
    if (typeof r.kind !== 'string' || !ROOM_KIND_SET.has(r.kind)) return false;
    if (typeof r.zone !== 'string' || !ZONE_SET.has(r.zone)) return false;
    if (typeof r.anchor !== 'boolean') return false;
  }

  if (!Array.isArray(l.links)) return false;
  for (let i = 0; i < l.links.length; i++) {
    const pair = l.links[i];
    if (!Array.isArray(pair) || pair.length !== 2 || !isInt(pair[0]) || !isInt(pair[1])) return false;
  }

  if (!Array.isArray(l.props)) return false;
  for (let i = 0; i < l.props.length; i++) {
    const p = l.props[i] as Record<string, unknown> | null;
    if (typeof p !== 'object' || p === null) return false;
    if (typeof p.kind !== 'string' || !PROP_KIND_SET.has(p.kind)) return false;
    if (!isFin(p.x) || !isFin(p.z) || !isBoundedInt(p.rot, 0, 3)) return false;
    if (typeof p.solid !== 'boolean' || typeof p.breakable !== 'boolean') return false;
    if (p.yaw !== undefined) {
      if (!isFin(p.yaw) || p.yaw < 0 || p.yaw >= TWO_PI) return false;
      const steps = (p.yaw * 8) / Math.PI;
      if (
        p.solid ||
        !LITTER_KIND_SET.has(p.kind) ||
        Math.round(steps) >= 16 ||
        Math.abs(steps - Math.round(steps)) >= 1e-10
      )
        return false;
    }
  }

  if (!Array.isArray(l.lights)) return false;
  for (let i = 0; i < l.lights.length; i++) {
    const li = l.lights[i] as Record<string, unknown> | null;
    if (typeof li !== 'object' || li === null) return false;
    if (typeof li.kind !== 'string' || !LIGHT_KIND_SET.has(li.kind)) return false;
    if (!isFin(li.x) || !isFin(li.y) || !isFin(li.z)) return false;
    if (!isBoundedInt(li.color, 0, 0xffffff)) return false;
    if (!isFin(li.intensity) || li.intensity <= 0 || !isFin(li.radius) || li.radius <= 0) return false;
    if (typeof li.flicker !== 'string' || !FLICKER_SET.has(li.flicker)) return false;
    if (!isBoundedInt(li.rot, 0, 3)) return false;
  }

  if (!Array.isArray(l.spawns)) return false;
  for (let i = 0; i < l.spawns.length; i++) {
    const s = l.spawns[i] as Record<string, unknown> | null;
    if (typeof s !== 'object' || s === null) return false;
    if (typeof s.kind !== 'string' || !ENEMY_KIND_SET.has(s.kind)) return false;
    if (!isFin(s.x) || !isFin(s.z) || !isInt(s.pack) || !isInt(s.room) || typeof s.elite !== 'boolean')
      return false;
    if (s.species !== undefined && typeof s.species !== 'string') return false;
    if (s.support !== undefined && (typeof s.support !== 'string' || !SUPPORT_ROLE_SET.has(s.support)))
      return false;
  }

  if (!Array.isArray(l.stations)) return false;
  for (let i = 0; i < l.stations.length; i++) {
    const st = l.stations[i] as Record<string, unknown> | null;
    if (typeof st !== 'object' || st === null) return false;
    if (typeof st.kind !== 'string' || !STATION_KIND_SET.has(st.kind)) return false;
    if (!isFin(st.x) || !isFin(st.z) || !isBoundedInt(st.rot, 0, 3)) return false;
  }

  if (l.obstacles !== undefined) {
    if (!Array.isArray(l.obstacles)) return false;
    for (let i = 0; i < l.obstacles.length; i++) {
      const o = l.obstacles[i] as Record<string, unknown> | null;
      if (typeof o !== 'object' || o === null) return false;
      if (!isFin(o.x) || !isFin(o.z) || !isFin(o.radius) || o.radius <= 0) return false;
    }
  }

  if (l.point !== undefined) {
    const pt = l.point as Record<string, unknown> | null;
    if (typeof pt !== 'object' || pt === null) return false;
    if (pt.kind !== 'store' && pt.kind !== 'offer') return false;
    if (!isFin(pt.x) || !isFin(pt.z) || !isInt(pt.room) || !isInt(pt.prop) || pt.prop < 0 || !isInt(pt.pack))
      return false;
  }

  return true;
}

/** Zero-clone structural validation plus exact schema parity with `LevelSchema`. */
export function validateLevel(level: Level): { ok: boolean; errors: string[] } {
  if (!matchesLevelSchema(level)) {
    const parsed = LevelSchema.safeParse(level);
    if (!parsed.success) {
      return {
        ok: false,
        errors: parsed.error.issues.slice(0, 10).map((i) => `schema: ${i.path.join('.')} ${i.message}`),
      };
    }
  }
  const errors: string[] = [];
  const { w, h, tiles, surface } = level;
  const total = w * h;
  if (tiles.length !== total) errors.push(`tiles length ${tiles.length} != ${total}`);
  if (surface.length !== total) errors.push(`surface length ${surface.length} != ${total}`);
  if (errors.length) return { ok: false, errors };

  const hexOut = { col: 0, row: 0 };
  const floorAt = (x: number, z: number) => {
    worldToHex(x, z, hexOut);
    const col = hexOut.col;
    const row = hexOut.row;
    return col >= 0 && row >= 0 && col < w && row < h && tiles[row * w + col] === TILE_FLOOR;
  };
  const cellOf = (x: number, z: number) => {
    worldToHex(x, z, hexOut);
    return hexOut.row * w + hexOut.col;
  };

  // floor enclosed by walls (6-hex-neighbourhood), with a surface
  for (let cy = 0; cy < h; cy++) {
    const dirs = (cy & 1) === 0 ? EVEN_DIRS : ODD_DIRS;
    const rowOff = cy * w;
    for (let cx = 0; cx < w; cx++) {
      const idx = rowOff + cx;
      if (tiles[idx] !== TILE_FLOOR) continue;
      if (surface[idx] === SURF_NONE) errors.push(`floor (${cx},${cy}) has no surface`);
      for (let d = 0; d < 6; d++) {
        const dir = dirs[d] as readonly [number, number];
        const nx = cx + dir[0];
        const ny = cy + dir[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || tiles[ny * w + nx] === TILE_VOID) {
          errors.push(`floor (${cx},${cy}) touches void`);
          break;
        }
      }
      if (errors.length > 20) return { ok: false, errors };
    }
  }

  const solid = new Uint8Array(total);
  for (let i = 0; i < level.props.length; i++) {
    const p = level.props[i];
    if (!p) continue;
    if (!floorAt(p.x, p.z)) errors.push(`prop ${i} (${p.kind}) not on floor`);
    else if (p.solid) solid[hexOut.row * w + hexOut.col] = 1;
  }
  for (let i = 0; i < level.lights.length; i++) {
    const l = level.lights[i];
    if (l && !floorAt(l.x, l.z)) errors.push(`light ${i} not on floor`);
  }
  for (let i = 0; i < level.spawns.length; i++) {
    const s = level.spawns[i];
    if (s && !floorAt(s.x, s.z)) errors.push(`spawn ${i} not on floor`);
  }
  for (let i = 0; i < level.stations.length; i++) {
    const s = level.stations[i];
    if (s && !floorAt(s.x, s.z)) errors.push(`station ${i} (${s.kind}) not on floor`);
  }
  if (!floorAt(level.start.x, level.start.z)) errors.push('start not on floor');
  if (!floorAt(level.exit.x, level.exit.z)) errors.push('exit not on floor');
  if (errors.length) return { ok: false, errors };

  const blockedPoint = (x: number, z: number) => solid[cellOf(x, z)] === 1;
  if (blockedPoint(level.start.x, level.start.z)) errors.push('solid prop on start');
  if (blockedPoint(level.exit.x, level.exit.z)) errors.push('solid prop on exit');
  for (const s of level.stations) {
    if (blockedPoint(s.x, s.z)) errors.push(`solid prop on station ${s.kind}`);
  }

  // walk from start over floor without solid props
  const dist = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const s0 = cellOf(level.start.x, level.start.z);
  dist[s0] = 0;
  queue[tail++] = s0;
  while (head < tail) {
    const c = queue[head++] as number;
    const cx = c % w;
    const cy = (c - cx) / w;
    const nextDist = (dist[c] as number) + 1;
    const dirs = (cy & 1) === 0 ? EVEN_DIRS : ODD_DIRS;
    for (let d = 0; d < 6; d++) {
      const dir = dirs[d] as readonly [number, number];
      const nx = cx + dir[0];
      const ny = cy + dir[1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (tiles[n] !== TILE_FLOOR || solid[n] || dist[n] !== -1) continue;
      dist[n] = nextDist;
      queue[tail++] = n;
    }
  }
  const reached = (x: number, z: number) => dist[cellOf(x, z)] !== -1;
  if (!reached(level.exit.x, level.exit.z)) errors.push('no path from start to exit');
  for (const r of level.rooms) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    if (
      cx < 0 ||
      cy < 0 ||
      cx >= w ||
      cy >= h ||
      tiles[cy * w + cx] !== TILE_FLOOR ||
      dist[cy * w + cx] === -1
    )
      errors.push(`room ${r.id} (${r.kind}) centre unreachable`);
  }
  for (let i = 0; i < level.spawns.length; i++) {
    const s = level.spawns[i];
    if (s && !reached(s.x, s.z)) errors.push(`spawn ${i} unreachable`);
  }
  for (const s of level.stations) {
    if (!reached(s.x, s.z)) errors.push(`station ${s.kind} unreachable`);
  }

  const ids = new Set<number>();
  for (const r of level.rooms) ids.add(r.id);
  if (ids.size !== level.rooms.length) errors.push('room ids are not unique');
  for (const [a, c] of level.links) {
    if (!ids.has(a) || !ids.has(c)) errors.push(`link ${a}-${c} names a missing room`);
  }
  for (const s of level.spawns) {
    if (!ids.has(s.room)) errors.push(`spawn names missing room ${s.room}`);
  }
  if (level.lights.length > MAX_LIGHTS) errors.push(`too many lights: ${level.lights.length}`);
  if (level.spawns.length > MAX_SPAWNS) errors.push(`too many spawns: ${level.spawns.length}`);

  if (SECTORS.has(level.theme)) {
    if (!level.rooms.some((r) => r.anchor)) errors.push('no anchor room');
    const start = level.rooms.find((r) => r.kind === 'start');
    const exit = level.rooms.find((r) => r.kind === 'exit');
    if (!start) errors.push('no start room');
    if (!exit) errors.push('no exit room');
    if (start && level.spawns.some((s) => s.room === start.id)) errors.push('spawns in the start room');
    if (exit) {
      const linked = level.links
        .filter(([a, c]) => a === exit.id || c === exit.id)
        .map(([a, c]) => (a === exit.id ? c : a));
      const guard = level.rooms.find(
        (r) => linked.includes(r.id) && (r.kind === 'elite' || r.kind === 'boss'),
      );
      if (!guard) errors.push('no elite or boss room next to the exit');
    }
    const ex = level.stations.find((s) => s.kind === 'exit');
    if (!ex || ex.x !== level.exit.x || ex.z !== level.exit.z) errors.push('no exit station at the exit');
    const r2 = SPAWN_CLEAR_RADIUS * SPAWN_CLEAR_RADIUS;
    for (let i = 0; i < level.spawns.length; i++) {
      const s = level.spawns[i];
      if (!s) continue;
      const dx = s.x - level.start.x;
      const dz = s.z - level.start.z;
      if (dx * dx + dz * dz < r2) errors.push(`spawn ${i} within ${SPAWN_CLEAR_RADIUS} m of start`);
    }
  }
  return { ok: errors.length === 0, errors };
}
