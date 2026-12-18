import type { Level } from '../../../src/sim/level/schema';
import { Surface, Tile } from '../../../src/sim/level/schema';

const SURFACE_CH: Record<number, string> = {
  [Surface.ASPHALT]: ',',
  [Surface.CONCRETE]: '.',
  [Surface.GRATE]: '=',
  [Surface.LINOLEUM]: '-',
  [Surface.FLOODED]: '~',
  [Surface.PLYWOOD]: '_',
};

/**
 * Prints a level as ASCII, one character per cell. Walls '#', void ' ', floor by surface
 * (',' asphalt, '.' concrete, '=' grate, '-' linoleum, '~' flooded, '_' plywood).
 * Overlays, later ones win: '*' light, 'o' solid prop, 'x' loose prop, 'e' spawn, 'E' elite spawn,
 * 'U' understudy, 'S' station, '@' start, '>' exit.
 */
export function levelToAscii(level: Level): string {
  const g: string[][] = [];
  for (let y = 0; y < level.h; y++) {
    const row: string[] = [];
    for (let x = 0; x < level.w; x++) {
      const i = y * level.w + x;
      const t = level.tiles[i];
      row.push(t === Tile.WALL ? '#' : t === Tile.FLOOR ? (SURFACE_CH[level.surface[i] ?? 0] ?? '?') : ' ');
    }
    g.push(row);
  }
  const put = (x: number, z: number, ch: string) => {
    const row = g[Math.floor(z)];
    if (row && Math.floor(x) >= 0 && Math.floor(x) < level.w) row[Math.floor(x)] = ch;
  };
  for (const l of level.lights) put(l.x, l.z, '*');
  for (const p of level.props) put(p.x, p.z, p.solid ? 'o' : 'x');
  for (const s of level.spawns) put(s.x, s.z, s.kind === 'understudy' ? 'U' : s.elite ? 'E' : 'e');
  for (const s of level.stations) put(s.x, s.z, 'S');
  put(level.start.x, level.start.z, '@');
  if (level.exit.x !== level.start.x || level.exit.z !== level.start.z) put(level.exit.x, level.exit.z, '>');
  return g.map((r) => r.join('')).join('\n');
}

/** Counts used in reports and tests. */
export function levelStats(level: Level) {
  return {
    size: `${level.w}x${level.h}`,
    rooms: level.rooms.filter((r) => r.kind !== 'corridor').length,
    corridors: level.rooms.filter((r) => r.kind === 'corridor').length,
    anchors: level.rooms.filter((r) => r.anchor).length,
    spawns: level.spawns.length,
    packs: new Set(level.spawns.map((s) => s.pack)).size,
    elites: level.spawns.filter((s) => s.elite).length,
    props: level.props.length,
    lights: level.lights.length,
  };
}
