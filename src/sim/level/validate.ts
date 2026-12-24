import { HEX_DIRS, worldToHex } from '../core';
import type { Level } from './schema';
import { LevelSchema, Surface, Tile } from './schema';
import { MAX_LIGHTS, MAX_SPAWNS, SPAWN_CLEAR_RADIUS } from './tuning';

const SECTORS = new Set(['tenement', 'foundry', 'stacks']);

/** Schema parse plus every structural check the game relies on. */
export function validateLevel(level: Level): { ok: boolean; errors: string[] } {
  const parsed = LevelSchema.safeParse(level);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, 10).map((i) => `schema: ${i.path.join('.')} ${i.message}`),
    };
  }
  const errors: string[] = [];
  const { w, h, tiles, surface } = level;
  if (tiles.length !== w * h) errors.push(`tiles length ${tiles.length} != ${w * h}`);
  if (surface.length !== w * h) errors.push(`surface length ${surface.length} != ${w * h}`);
  if (errors.length) return { ok: false, errors };

  const inside = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < w && cy < h;
  const tile = (cx: number, cy: number) => (inside(cx, cy) ? (tiles[cy * w + cx] as number) : Tile.VOID);
  const floorAt = (x: number, z: number) => {
    const { col, row } = worldToHex(x, z);
    return tile(col, row) === Tile.FLOOR;
  };
  const cellOf = (x: number, z: number) => {
    const { col, row } = worldToHex(x, z);
    return row * w + col;
  };

  // floor enclosed by walls (6-hex-neighbourhood), with a surface
  for (let cy = 0; cy < h; cy++) {
    const dirs = HEX_DIRS[cy & 1] as readonly (readonly [number, number])[];
    for (let cx = 0; cx < w; cx++) {
      if (tile(cx, cy) !== Tile.FLOOR) continue;
      if (surface[cy * w + cx] === Surface.NONE) errors.push(`floor (${cx},${cy}) has no surface`);
      for (let d = 0; d < 6; d++) {
        const [dx, dy] = dirs[d] as readonly [number, number];
        if (tile(cx + dx, cy + dy) === Tile.VOID) {
          errors.push(`floor (${cx},${cy}) touches void`);
          break;
        }
      }
      if (errors.length > 20) return { ok: false, errors };
    }
  }

  const solid = new Uint8Array(w * h);
  level.props.forEach((p, i) => {
    if (!floorAt(p.x, p.z)) errors.push(`prop ${i} (${p.kind}) not on floor`);
    else if (p.solid) solid[cellOf(p.x, p.z)] = 1;
  });
  level.lights.forEach((l, i) => {
    if (!floorAt(l.x, l.z)) errors.push(`light ${i} not on floor`);
  });
  level.spawns.forEach((s, i) => {
    if (!floorAt(s.x, s.z)) errors.push(`spawn ${i} not on floor`);
  });
  level.stations.forEach((s, i) => {
    if (!floorAt(s.x, s.z)) errors.push(`station ${i} (${s.kind}) not on floor`);
  });
  if (!floorAt(level.start.x, level.start.z)) errors.push('start not on floor');
  if (!floorAt(level.exit.x, level.exit.z)) errors.push('exit not on floor');
  if (errors.length) return { ok: false, errors };

  const blockedPoint = (x: number, z: number) => solid[cellOf(x, z)] === 1;
  if (blockedPoint(level.start.x, level.start.z)) errors.push('solid prop on start');
  if (blockedPoint(level.exit.x, level.exit.z)) errors.push('solid prop on exit');
  for (const s of level.stations) if (blockedPoint(s.x, s.z)) errors.push(`solid prop on station ${s.kind}`);

  // walk from start over floor without solid props
  const dist = new Int32Array(w * h).fill(-1);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const s0 = cellOf(level.start.x, level.start.z);
  dist[s0] = 0;
  queue[tail++] = s0;
  while (head < tail) {
    const c = queue[head++] as number;
    const cx = c % w;
    const cy = (c - cx) / w;
    const dirs = HEX_DIRS[cy & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      const [dx, dy] = dirs[d] as readonly [number, number];
      const nx = cx + dx;
      const ny = cy + dy;
      if (tile(nx, ny) !== Tile.FLOOR) continue;
      const n = ny * w + nx;
      if (solid[n] || dist[n] !== -1) continue;
      dist[n] = (dist[c] as number) + 1;
      queue[tail++] = n;
    }
  }
  const reached = (x: number, z: number) => dist[cellOf(x, z)] !== -1;
  if (!reached(level.exit.x, level.exit.z)) errors.push('no path from start to exit');
  for (const r of level.rooms) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    if (!inside(cx, cy) || tile(cx, cy) !== Tile.FLOOR || dist[cy * w + cx] === -1)
      errors.push(`room ${r.id} (${r.kind}) centre unreachable`);
  }
  level.spawns.forEach((s, i) => {
    if (!reached(s.x, s.z)) errors.push(`spawn ${i} unreachable`);
  });
  level.stations.forEach((s) => {
    if (!reached(s.x, s.z)) errors.push(`station ${s.kind} unreachable`);
  });

  const ids = new Set(level.rooms.map((r) => r.id));
  if (ids.size !== level.rooms.length) errors.push('room ids are not unique');
  for (const [a, c] of level.links)
    if (!ids.has(a) || !ids.has(c)) errors.push(`link ${a}-${c} names a missing room`);
  for (const s of level.spawns) if (!ids.has(s.room)) errors.push(`spawn names missing room ${s.room}`);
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
    level.spawns.forEach((s, i) => {
      if ((s.x - level.start.x) ** 2 + (s.z - level.start.z) ** 2 < r2)
        errors.push(`spawn ${i} within ${SPAWN_CLEAR_RADIUS} m of start`);
    });
  }
  return { ok: errors.length === 0, errors };
}
