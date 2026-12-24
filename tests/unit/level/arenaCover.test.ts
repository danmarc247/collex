/** Bosses and floor guards fit through every gap beside cover in their arenas (Collex-3yyr). */
import { describe, expect, test } from 'vitest';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { buildLevel, type Level } from '../../../src/sim/level';
import { ARENA_GAP, narrowCoverGaps, openArenas } from '../../../src/sim/level/arenaCover';
import { LevelBuilder } from '../../../src/sim/level/builder';
import { Surface } from '../../../src/sim/level/schema';
import { ENEMY, ENEMY_STATS } from '../../../src/sim/tuning';

function arena(kind: 'boss' | 'combat', cover: readonly (readonly [number, number])[]) {
  const b = new LevelBuilder(20, 20);
  const room = { id: 0, x: 2, y: 2, w: 16, h: 16 };
  b.fillRect(room, Surface.CONCRETE);
  b.enclose();
  b.rooms.push({ ...room, kind, zone: 'foundry', anchor: false });
  for (const [x, y] of cover) expect(b.addProp('crate', x, y, 0)).toBe(true);
  return b;
}
const solids = (b: LevelBuilder) => b.props.filter((p) => p.solid).map((p) => [p.x - 0.5, p.z - 0.5]);

/** Cover cells of the arenas of a finished level that leave a gap a guard does not fit through. */
function gapsOf(level: Level): string[] {
  const { w, h } = level;
  const blocked = new Uint8Array(w * h);
  level.tiles.forEach((t, i) => {
    blocked[i] = t === 1 ? 0 : 1;
  });
  const cover = level.props.filter((p) => p.solid).map((p) => worldToHex(p.x, p.z));
  for (const { col, row } of cover) blocked[row * w + col] = 1;
  const arenas = level.rooms.filter((r) => ['boss', 'elite', 'exit'].includes(r.kind));
  return cover
    .filter(({ col, row }) =>
      arenas.some((r) => col >= r.x && col < r.x + r.w && row >= r.y && row < r.y + r.h),
    )
    .filter(({ col, row }) => narrowCoverGaps(blocked, w, h, col, row))
    .map(({ col, row }) => `${level.theme} ${level.seed}: ${col},${row}`);
}

describe('cover in arenas', () => {
  test('the limit is wider than the widest body', () => {
    expect(ARENA_GAP).toBe(2.7);
    expect(2 * ENEMY_STATS.understudy.radius * ENEMY.eliteRadius).toBeLessThan(ARENA_GAP);
  });

  test('cover with two free cells between turns into flat rubble, cover with three stays', () => {
    const b = arena('boss', [
      [6, 9],
      [9, 9],
      [13, 9],
    ]);
    openArenas(b);
    expect(solids(b)).toEqual([
      [6, 9],
      [13, 9],
    ]);
    expect(b.props[1]).toMatchObject({ kind: 'rubble', solid: false });
    expect(b.solid[b.idx(9, 9)]).toBe(0);
  });

  test('four rows apart is still too narrow: the corners of the cells are 2.48 m apart', () => {
    const b = arena('boss', [
      [9, 6],
      [9, 10],
    ]);
    const a = hexToWorld(9, 6);
    const c = hexToWorld(9, 10);
    expect(Math.abs(a.z - c.z) - 1.24).toBeCloseTo(2.48);
    openArenas(b);
    expect(solids(b)).toEqual([[9, 6]]);
  });

  test('cover that touches a wall or other cover stays', () => {
    const cover = [
      [2, 8],
      [9, 9],
      [10, 9],
    ] as const;
    const b = arena('boss', cover);
    openArenas(b);
    expect(solids(b)).toEqual(cover);
  });

  test('ordinary rooms keep their cover', () => {
    const b = arena('combat', [
      [6, 9],
      [9, 9],
    ]);
    openArenas(b);
    expect(solids(b)).toHaveLength(2);
  });

  test('generated arenas hold no gap below 2.7 m beside cover, and cover is left', () => {
    let cover = 0;
    for (const theme of ['tenement', 'foundry', 'stacks'] as const)
      for (let seed = 1; seed <= 25; seed++) {
        const level = buildLevel(theme, seed, seed % 6);
        expect(gapsOf(level)).toEqual([]);
        for (const r of level.rooms)
          if (['boss', 'elite', 'exit'].includes(r.kind))
            cover += level.props.filter((p) => {
              const { col, row } = worldToHex(p.x, p.z);
              return p.solid && col >= r.x && col < r.x + r.w && row >= r.y && row < r.y + r.h;
            }).length;
      }
    expect(cover).toBeGreaterThan(75);
  });
});
