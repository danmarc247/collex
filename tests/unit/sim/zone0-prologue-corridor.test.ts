import { describe, expect, it } from 'vitest';
import { HEX_DIRS, hexToWorld, worldToHex } from '../../../src/sim/core';
import { sectorTileset } from '../../../src/sim/enemies/tilesets';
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
  prologueDropPoint,
  prologuePlaces,
  prologueRoute,
} from '../../../src/sim/level/prologueCorridor';
import { LevelSchema, Tile } from '../../../src/sim/level/schema';
import { lineOfSight } from '../../../src/sim/level/spawnSafety';
import { validateLevel } from '../../../src/sim/level/validate';

type Point = { x: number; z: number };

/** Metres of the shortest walkable way from cell to cell; Infinity without one. */
function walk(level: ReturnType<typeof buildPrologueCorridorLevel>, from: Point, to: Point): number {
  const { w, h, tiles, props } = level;
  const cell = (p: Point) => {
    const { col, row } = worldToHex(p.x, p.z);
    return row * w + col;
  };
  const solid = new Set(props.filter((p) => p.solid).map(cell));
  const start = cell(from);
  const goal = cell(to);
  const steps = new Map([[start, 0]]);
  const queue = [start];
  for (const cur of queue) {
    if (cur === goal) return (steps.get(cur) ?? 0) * HEX_STEP;
    const row = Math.floor(cur / w);
    const col = cur - row * w;
    for (const [dx, dy] of HEX_DIRS[row & 1] as readonly (readonly [number, number])[]) {
      const next = (row + dy) * w + col + dx;
      if (col + dx < 0 || col + dx >= w || row + dy < 0 || row + dy >= h) continue;
      if (steps.has(next) || solid.has(next) || tiles[next] !== Tile.FLOOR) continue;
      steps.set(next, (steps.get(cur) ?? 0) + 1);
      queue.push(next);
    }
  }
  return Number.POSITIVE_INFINITY;
}
const HEX_STEP = hexToWorld(1, 0).x - hexToWorld(0, 0).x;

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
    expect(level.h).toBeLessThanOrEqual(34);
  });

  it('Route is longer and not straight: 52 to 62 m with two bends', () => {
    const level = buildPrologueCorridorLevel();
    const way = walk(level, level.start, level.exit);
    expect(lineOfSight(level, level.start, level.exit)).toBe(false);
    expect(way).toBeGreaterThanOrEqual(52);
    expect(way).toBeLessThanOrEqual(62);
    expect(way).toBeGreaterThan(1.1 * Math.hypot(level.exit.x - level.start.x, level.exit.z - level.start.z));
    const turns = prologueRoute()
      .slice(1)
      .map((b, i, legs) => {
        const a = i === 0 ? level.start : (legs[i - 1] as Point);
        return Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'east' : 'south';
      });
    expect(turns.filter((t, i) => i === 0 || t !== turns[i - 1])).toEqual(['east', 'south', 'east']);
  });

  it('Distances between places: seam, encounter bay and exit are each at least 12 m apart', () => {
    const level = buildPrologueCorridorLevel();
    const { dash, combat } = prologuePlaces();
    expect(walk(level, level.start, dash)).toBeGreaterThanOrEqual(12);
    expect(walk(level, dash, combat)).toBeGreaterThanOrEqual(12);
    expect(walk(level, prologueDropPoint(), level.exit)).toBeGreaterThanOrEqual(12);
  });

  it('places exactly 3 non-elite, non-boss enemies in the encounter bay with clean spacing', () => {
    const level = buildPrologueCorridorLevel();
    const { combat } = prologuePlaces();

    expect(level.spawns).toHaveLength(3);
    for (const spawn of level.spawns) {
      expect(spawn.elite).toBe(false);
      expect(spawn.kind).not.toBe('understudy');
      expect(spawn.z).toBeGreaterThan(combat.z);
      expect(spawn.x).toBeLessThan(level.exit.x - 10);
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

  it('places the exit station at the exit and keeps props off the way', () => {
    const level = buildPrologueCorridorLevel();
    const exitStation = level.stations.find((s) => s.kind === 'exit');

    expect(exitStation).toBeDefined();
    expect(exitStation?.x).toBe(level.exit.x);
    expect(exitStation?.z).toBe(level.exit.z);

    // Props are breakable and stand off the way, so nobody has to walk round one.
    expect(level.props.length).toBeGreaterThanOrEqual(12);
    const route = prologueRoute();
    for (const prop of level.props) {
      expect(prop.breakable).toBe(true);
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1] as Point;
        const b = route[i] as Point;
        const nx = Math.min(Math.max(prop.x, Math.min(a.x, b.x)), Math.max(a.x, b.x));
        const nz = Math.min(Math.max(prop.z, Math.min(a.z, b.z)), Math.max(a.z, b.z));
        expect(Math.hypot(prop.x - nx, prop.z - nz)).toBeGreaterThan(1.2);
      }
    }

    // Lamp posts stand off the way too.
    for (const light of level.lights) {
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1] as Point;
        const b = route[i] as Point;
        const nx = Math.min(Math.max(light.x, Math.min(a.x, b.x)), Math.max(a.x, b.x));
        const nz = Math.min(Math.max(light.z, Math.min(a.z, b.z)), Math.max(a.z, b.z));
        expect(Math.hypot(light.x - nx, light.z - nz)).toBeGreaterThan(1.2);
      }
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
