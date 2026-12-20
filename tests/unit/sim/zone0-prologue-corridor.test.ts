import { describe, expect, it } from 'vitest';
import { sectorTileset } from '../../../src/sim/enemies/tilesets';
import { HEX_DIRS, worldToHex } from '../../../src/sim/hex';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import {
  buildPrologueCorridorLevel as buildFromGenerate,
  PROLOGUE_ZONE_ID as zoneIdFromGenerate,
} from '../../../src/sim/level/generate';
import {
  buildPrologueCorridorLevel,
  createPrologueGuaranteedWhiteDrop,
  PROLOGUE_DEFAULT_SEED,
  PROLOGUE_ZONE_ID,
} from '../../../src/sim/level/prologueCorridor';
import { LevelSchema, Tile } from '../../../src/sim/level/schema';
import { validateLevel } from '../../../src/sim/level/validate';

function hasWalkablePath(level: ReturnType<typeof buildPrologueCorridorLevel>): boolean {
  const { w, h, tiles, props } = level;
  const solid = new Uint8Array(w * h);
  for (const p of props) {
    if (!p.solid) continue;
    const { col, row } = worldToHex(p.x, p.z);
    if (col >= 0 && row >= 0 && col < w && row < h) solid[row * w + col] = 1;
  }
  const startCell = worldToHex(level.start.x, level.start.z);
  const exitCell = worldToHex(level.exit.x, level.exit.z);
  const startIdx = startCell.row * w + startCell.col;
  const exitIdx = exitCell.row * w + exitCell.col;
  if (tiles[startIdx] !== Tile.FLOOR || solid[startIdx]) return false;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const cur = queue[head++] as number;
    if (cur === exitIdx) return true;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const dirs = HEX_DIRS[cy & 1] as readonly (readonly [number, number])[];
    for (let d = 0; d < 6; d++) {
      const [dx, dy] = dirs[d] as readonly [number, number];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (visited[ni] || solid[ni] || tiles[ni] !== Tile.FLOOR) continue;
      visited[ni] = 1;
      queue[tail++] = ni;
    }
  }
  return false;
}

describe('Zone 0 Prologue Corridor (zone0_prologue)', () => {
  it('exports the stable zone id and re-exports cleanly from generate.ts', () => {
    expect(PROLOGUE_ZONE_ID).toBe('zone0_prologue');
    expect(zoneIdFromGenerate).toBe(PROLOGUE_ZONE_ID);
    expect(buildFromGenerate).toBe(buildPrologueCorridorLevel);
  });

  it('builds a valid corroded_noir tenement LevelData at depth 0 with a walkable start-to-exit path', () => {
    const level = buildPrologueCorridorLevel();

    expect(LevelSchema.safeParse(level).success).toBe(true);
    expect(validateLevel(level)).toEqual({ ok: true, errors: [] });
    expect(level.theme).toBe('tenement');
    expect(level.depth).toBe(0);
    expect(sectorTileset('tenement', level.seed, level.depth)).toBe('corroded_noir');
    expect(level.w).toBeLessThanOrEqual(52);
    expect(level.h).toBeLessThanOrEqual(24);
    expect(hasWalkablePath(level)).toBe(true);
  });

  it('places exactly 3 non-elite, non-boss enemies at least 16 m east of start with clean spacing', () => {
    const level = buildPrologueCorridorLevel();

    expect(level.spawns).toHaveLength(3);
    for (const spawn of level.spawns) {
      expect(spawn.elite).toBe(false);
      expect(spawn.kind).not.toBe('understudy');
      const eastOffset = spawn.x - level.start.x;
      expect(eastOffset).toBeGreaterThanOrEqual(16);
      expect(eastOffset).toBeLessThanOrEqual(34);
    }

    // Enemies are spaced cleanly apart so each target is readable.
    for (let i = 0; i < level.spawns.length; i++) {
      for (let j = i + 1; j < level.spawns.length; j++) {
        const a = level.spawns[i];
        const b = level.spawns[j];
        if (!a || !b) continue;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(2.5);
      }
    }
  });

  it('places the exit station east of the encounter bay and keeps interior props off the center lane', () => {
    const level = buildPrologueCorridorLevel();
    const exitStation = level.stations.find((s) => s.kind === 'exit');

    expect(exitStation).toBeDefined();
    expect(exitStation?.x).toBe(level.exit.x);
    expect(exitStation?.z).toBe(level.exit.z);

    const easternmostSpawnX = Math.max(...level.spawns.map((s) => s.x));
    expect(level.exit.x).toBeGreaterThan(easternmostSpawnX + 4);
    expect(level.exit.x - level.start.x).toBeGreaterThanOrEqual(34);

    // Interior props are breakable and tucked along the corridor edges (never blocking rows 6..9).
    expect(level.props.length).toBeGreaterThanOrEqual(6);
    for (const prop of level.props) {
      expect(prop.breakable).toBe(true);
      const { row } = worldToHex(prop.x, prop.z);
      expect(row < 6 || row > 9).toBe(true);
    }

    // Corridor has sodium and cyan lighting marking the beats.
    expect(level.lights.length).toBeGreaterThanOrEqual(8);
  });

  it('creates a guaranteed hard-coded White (T1, 0-affix, Lv 1) starter loot drop', () => {
    const item = createPrologueGuaranteedWhiteDrop(42);

    expect(ItemSchema.safeParse(item).success).toBe(true);
    expect(item.id).toBe(42);
    expect(item.tier).toBe(1);
    expect(item.affixes).toEqual([]);
    expect(item.level).toBe(1);
    expect(item.kind).toBe('chest');
    expect(item.effects).toEqual([]);
    expect(Object.keys(item.stats).length).toBeGreaterThan(0);

    // Clamps non-positive ids safely to a valid positive integer.
    const clamped = createPrologueGuaranteedWhiteDrop(0);
    expect(clamped.id).toBe(1);
    expect(ItemSchema.safeParse(clamped).success).toBe(true);
  });

  it('is strictly deterministic for any given seed', () => {
    const a = buildPrologueCorridorLevel(PROLOGUE_DEFAULT_SEED);
    const b = buildPrologueCorridorLevel(PROLOGUE_DEFAULT_SEED);
    expect(a).toEqual(b);

    const c = buildPrologueCorridorLevel(7);
    const d = buildPrologueCorridorLevel(7);
    expect(c).toEqual(d);
    expect(c.seed).toBe(7);
  });
});
