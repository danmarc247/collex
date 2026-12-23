/**
 * Enemy placement by rule: one test (at least) per scenario of
 * `openspec/changes/archive/2026-12-23-enemy-placement/specs/enemy-placement/spec.md`.
 */
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { resolveTileset } from '../../../src/game/view/level/tilesets';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { SpeciesSpec } from '../../../src/sim/enemies/ecology';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { sectorTileset, speciesById } from '../../../src/sim/enemies/tilesets';
import { HEX_DIRS, hexToWorld, worldToHex } from '../../../src/sim/hex';
import { buildLevel, hashLevel } from '../../../src/sim/level/index';
import {
  densityRange,
  densityStep,
  eliteEvery,
  lineOfSight,
  roleSpecies,
  roomTemplateAt,
  routeRooms,
  swarmCap,
} from '../../../src/sim/level/placement';
import { AREA_TOP_UP, CAMPAIGN_FLOOR_ENEMIES, TEMPLATES } from '../../../src/sim/level/placementTuning';
import type { Level, Spawn } from '../../../src/sim/level/schema';
import { Tile } from '../../../src/sim/level/schema';
import { BUILD_136_DENSITY_PER_100, MAX_SPAWNS, type SectorTheme } from '../../../src/sim/level/tuning';
import { createRng } from '../../../src/sim/rng';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { Enemy, Health } from '../../../src/sim/traits';
import { ENEMY_STATS } from '../../../src/sim/tuning';

type Case = { theme: SectorTheme; seed: number; depth: number };

const caseArb = fc.record({
  theme: fc.constantFrom<SectorTheme>('tenement', 'foundry', 'stacks'),
  seed: fc.integer(),
  depth: fc.integer({ min: 0, max: 14 }),
});
const levelOf = (c: Case) => buildLevel(c.theme, c.seed, c.theme === 'stacks' ? c.depth : 0);
/** 60 random sectors shared by the property checks (fixed fast-check seed: reproducible). */
const SAMPLE: Level[] = (await fc.sample(caseArb, { numRuns: 60, seed: 42 })).map(levelOf);

// ---------------------------------------------------------------- helpers on a built level

const cellOf = (x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return [col, row] as const;
};

/** Walk distance (hex steps) from the start over floor without solid props; -1 unreachable. */
function walk(level: Level): Int32Array {
  const { w, h, tiles } = level;
  const solid = new Uint8Array(w * h);
  for (const p of level.props) if (p.solid) solid[(([c, r]) => r * w + c)(cellOf(p.x, p.z))] = 1;
  const dist = new Int32Array(w * h).fill(-1);
  const [sx, sy] = cellOf(level.start.x, level.start.z);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    const x = c % w;
    const y = (c - x) / w;
    for (const [dx, dy] of HEX_DIRS[y & 1] as readonly (readonly [number, number])[]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (tiles[n] !== Tile.FLOOR || solid[n] || dist[n] !== -1) continue;
      dist[n] = (dist[c] as number) + 1;
      queue.push(n);
    }
  }
  return dist;
}

const packsOf = (level: Level) => {
  const m = new Map<number, Spawn[]>();
  for (const s of level.spawns) m.set(s.pack, [...(m.get(s.pack) ?? []), s]);
  return m;
};
const species = (s: Spawn) => speciesById(s.species ?? '') as SpeciesSpec;
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const roomKind = (level: Level, id: number) => level.rooms.find((r) => r.id === id)?.kind;
const isAnchor = (level: Level, id: number) => level.rooms.find((r) => r.id === id)?.anchor === true;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const SHALLOW: Level[] = (['tenement', 'foundry', 'stacks'] as const).flatMap((theme) =>
  [1, 2, 3].map((seed) => buildLevel(theme, seed, theme === 'stacks' ? 2 : 0)),
);

// ---------------------------------------------------------------- density curve

describe('Density curve by depth step', () => {
  test('Stacks steps', () => {
    expect([1, 4, 8, 14].map((d) => densityRange('stacks', d))).toEqual([
      [240, 300],
      [340, 400],
      [440, 500],
      [590, 600],
    ]);
    expect(densityRange('tenement', 0)).toEqual([165, 185]);
    expect(densityRange('foundry', 0)).toEqual([180, 198]);
    expect([densityStep('tenement', 0), densityStep('foundry', 0), densityStep('stacks', 9)]).toEqual([
      0, 1, 4,
    ]);
  });

  // growing-sectors: the Stacks total follows floor area x theme density, capped at 600
  test('Counts inside the curve', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const l = levelOf(c);
        expect(l.spawns.length).toBeLessThanOrEqual(MAX_SPAWNS);
        if (c.theme !== 'stacks') return;
        let floor = 0;
        for (const t of l.tiles) if (t === Tile.FLOOR) floor++;
        const target = Math.min(MAX_SPAWNS, Math.ceil((floor / 100) * BUILD_136_DENSITY_PER_100[c.theme]));
        expect(l.spawns.length, `${c.theme} seed ${c.seed}: ${floor} floor cells`).toBeGreaterThanOrEqual(
          Math.floor(target * 0.97),
        );
      }),
      { numRuns: 40, seed: 3 },
    );
  }, 60_000);

  // growing-sectors: from floor 1 the side is fixed and the total sits at the cap, so the per-seed
  // comparison became a comparison of medians (the floor share still varies a little per seed)
  test('Deeper floors are denser (median over seeds 1 to 20, up to the MAX_SPAWNS cap)', () => {
    const med = (depth: number) => {
      const xs = Array.from({ length: 20 }, (_, i) => buildLevel('stacks', i + 1, depth).spawns.length).sort(
        (a, b) => a - b,
      );
      return ((xs[9] as number) + (xs[10] as number)) / 2;
    };
    expect(med(9)).toBeGreaterThanOrEqual(med(1));
  }, 60_000);
});

describe('Campaign floor total', () => {
  const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
  const campaign = (['tenement', 'foundry'] as const).flatMap((theme) =>
    SEEDS.map((seed) => ({ theme, seed, level: buildLevel(theme, seed, 0) })),
  );

  test('Every campaign zone stays in range', () => {
    const [lo, hi] = CAMPAIGN_FLOOR_ENEMIES;
    expect([lo, hi]).toEqual([150, 200]);
    const inRange = (level: Level, name: string) => {
      expect(level.spawns.length, name).toBeGreaterThanOrEqual(lo);
      expect(level.spawns.length, name).toBeLessThanOrEqual(hi);
    };
    for (const c of campaign) inRange(c.level, `${c.theme} seed ${c.seed}`);
    for (const zone of Object.keys(TILESET_ECOLOGIES))
      for (const seed of [2, 77, 4101]) inRange(buildLevel('foundry', seed, 2, zone), `${zone} seed ${seed}`);
    fc.assert(
      fc.property(fc.constantFrom('tenement' as const, 'foundry' as const), fc.integer(), (theme, seed) =>
        inRange(buildLevel(theme, seed, 0), `${theme} seed ${seed}`),
      ),
      { numRuns: 60, seed: 11 },
    );
  }, 60_000);

  test('Packs keep their size: fewer packs, not smaller ones', () => {
    const sizes = campaign.flatMap((c) => [...packsOf(c.level).values()].map((m) => m.length));
    sizes.sort((a, b) => a - b);
    expect(sizes[sizes.length >> 1]).toBeGreaterThanOrEqual(7);
  });

  test('Route stays guarded', () => {
    let long = 0;
    for (const { theme, seed, level: l } of campaign) {
      const start = l.rooms.find((r) => r.kind === 'start');
      const exit = l.rooms.find((r) => r.kind === 'exit');
      if (!start || !exit) throw new Error('rooms');
      const route = routeRooms(l.rooms.length, l.links, start.id, exit.id);
      const maxGap = route.length > 16 ? 3 : 0;
      if (maxGap > 0) long++;
      let gap = 0;
      for (const id of route) {
        const r = l.rooms.find((o) => o.id === id);
        if (!r || id === start.id || id === exit.id) continue;
        const c = hexToWorld(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2));
        gap = dist(c, l.start) > 20 && !l.spawns.some((s) => s.room === id) ? gap + 1 : 0;
        expect(gap, `${theme} seed ${seed} room ${id}, route of ${route.length}`).toBeLessThanOrEqual(maxGap);
      }
    }
    expect(long, 'floors with a very long route').toBeGreaterThan(0);
  });

  test('Endless play is separate', () => {
    expect(AREA_TOP_UP).toEqual({ tenement: false, foundry: false, stacks: true });
    expect(densityRange('stacks', 0)).toEqual([240, 300]);
    expect(buildLevel('stacks', 7, 6).spawns.length).toBeGreaterThan(CAMPAIGN_FLOOR_ENEMIES[1] * 2);
  });
});

describe('Pressure rises along the route', () => {
  test('Second half is busier', () => {
    let early = 0;
    let late = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const l = buildLevel('tenement', seed, 0);
      const d = walk(l);
      const [ex, ey] = cellOf(l.exit.x, l.exit.z);
      const exitD = d[ey * l.w + ex] as number;
      for (const s of l.spawns) {
        const [x, y] = cellOf(s.x, s.z);
        if ((d[y * l.w + x] as number) / exitD > 0.5) late++;
        else early++;
      }
    }
    expect(late).toBeGreaterThan(early);
  }, 60_000);
});

// ---------------------------------------------------------------- safety and cells

describe('Safe start', () => {
  test('Safe radius (and nothing in sight within 20 m)', () => {
    for (const l of SAMPLE) {
      const start = l.rooms.find((r) => r.kind === 'start');
      for (const s of l.spawns) {
        expect(dist(s, l.start)).toBeGreaterThanOrEqual(12);
        if (dist(s, l.start) < 20) expect(lineOfSight(l, s, l.start)).toBe(false);
        expect(s.room).not.toBe(start?.id);
        const [x, y] = cellOf(s.x, s.z);
        const [sx, sy] = cellOf(l.start.x, l.start.z);
        const a = hexToWorld(x, y);
        const b = hexToWorld(sx, sy);
        if (dist(a, b) < 20) expect(lineOfSight(l, a, b)).toBe(false);
      }
    }
  });

  test('Out of view: line of sight over open floor, blocked by a wall', () => {
    const w = 40;
    const tiles = new Array<number>(w * w).fill(Tile.FLOOR);
    const grid = { w, h: w, tiles };
    const start = hexToWorld(5, 20);
    const spot = hexToWorld(19, 20); // about 15 m east
    expect(dist(start, spot)).toBeGreaterThan(14);
    expect(dist(start, spot)).toBeLessThan(16);
    expect(lineOfSight(grid, start, spot)).toBe(true);
    for (let y = 0; y < w; y++) tiles[y * w + 12] = Tile.WALL;
    expect(lineOfSight(grid, start, spot)).toBe(false);
  });
});

describe('Valid spawn cells', () => {
  test('Reachable, free and apart', () => {
    for (const l of SAMPLE) {
      const d = walk(l);
      const props = new Set(l.props.map((p) => cellOf(p.x, p.z).join(',')));
      const seen = new Set<string>();
      for (const s of l.spawns) {
        const [x, y] = cellOf(s.x, s.z);
        const key = `${x},${y}`;
        expect(l.tiles[y * l.w + x]).toBe(Tile.FLOOR);
        expect(props.has(key)).toBe(false);
        expect(d[y * l.w + x]).toBeGreaterThanOrEqual(0);
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
      // different packs at least 2 m apart (spatial hash keeps this linear)
      const bucket = new Map<string, Spawn[]>();
      const key = (x: number, z: number) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
      for (const s of l.spawns) bucket.set(key(s.x, s.z), [...(bucket.get(key(s.x, s.z)) ?? []), s]);
      for (const s of l.spawns) {
        const bx = Math.floor(s.x / 2);
        const bz = Math.floor(s.z / 2);
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++)
            for (const o of bucket.get(`${bx + i},${bz + j}`) ?? [])
              if (o.pack !== s.pack) expect(dist(o, s)).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

// ---------------------------------------------------------------- templates and elites

describe('Pack templates from roles', () => {
  test('ordinary pack role ranges before progress and depth bonuses', () => {
    const ranges = Object.fromEntries(
      Object.entries(TEMPLATES).map(([id, roles]) => [
        id,
        roles.map(([role, min, max]) => `${role} ${min}-${max}`).join(', '),
      ]),
    );
    expect(ranges).toMatchObject({
      squad: 'front 3-5, ranged 2-3, runner 1-2',
      skirmish: 'runner 3-5, front 2-2, ranged 1-2',
      firing_line: 'ranged 3-5, front 2-3',
      heavy_post: 'heavy 1-1, front 2-3, ranged 1-2',
      elite_guard: 'elite 1-1, front 2-4, ranged 1-2, runner 1-2, heavy 0-1',
      ambush: 'runner 3-5, front 2-3, ranged 1-1',
    });
  });
  test('elite guard cadence starts at the first full interval and caps at every other room pack', () => {
    for (const [step, interval] of [
      [0, 4],
      [1, 4],
      [2, 3],
      [3, 3],
      [4, 2],
      [9, 2],
    ] as const) {
      const rng = createRng(7);
      for (let ordinal = 1; ordinal <= 24; ordinal++) {
        expect(roomTemplateAt(ordinal, step, rng) === 'elite_guard').toBe(ordinal % interval === 0);
      }
    }
  });

  test('Pack sizes stay readable near the surface', () => {
    for (const l of SHALLOW) for (const [, m] of packsOf(l)) expect(m.length).toBeLessThanOrEqual(16);
  });

  test('Runners never alone', () => {
    for (const l of SAMPLE)
      for (const [, m] of packsOf(l)) {
        if (m.every((s) => species(s).tier === 'swarm')) continue;
        if (!m.some((s) => s.kind === 'runner')) continue;
        expect(m.filter((s) => s.kind !== 'runner').length).toBeGreaterThanOrEqual(3);
      }
  });

  test('Swarm size by step', () => {
    expect([swarmCap(0), swarmCap(3), swarmCap(9)]).toEqual([16, 20, 30]);
    for (const l of SAMPLE) {
      const cap = swarmCap(densityStep(l.theme as SectorTheme, l.depth));
      for (const [, m] of packsOf(l)) {
        if (!m.some((s) => species(s).tier === 'swarm')) continue;
        expect(new Set(m.map((s) => s.species)).size).toBe(1);
        expect(m.length).toBeLessThanOrEqual(cap);
      }
    }
  });
});

describe('Elites lead a pack that can rally', () => {
  test('Escorts around the elite', () => {
    for (const l of SAMPLE)
      for (const [, m] of packsOf(l))
        for (const e of m.filter((s) => s.elite)) {
          const escorts = m.filter((s) => !s.elite);
          expect(escorts.length).toBeGreaterThanOrEqual(3);
          expect(escorts.filter((s) => dist(s, e) <= 4).length).toBeGreaterThanOrEqual(3);
        }
  });

  test('Elite share', () => {
    for (const l of SHALLOW) {
      const packs = packsOf(l).size;
      expect(l.spawns.filter((s) => s.elite).length).toBeGreaterThanOrEqual(
        Math.max(1, Math.floor(packs / 6)),
      );
    }
    expect([eliteEvery(0), eliteEvery(2), eliteEvery(4), eliteEvery(9)]).toEqual([4, 3, 2, 2]);
  });
});

describe('Front line toward the player', () => {
  test('Ranged behind the front', () => {
    let checked = 0;
    for (const l of SAMPLE.slice(0, 20)) {
      const d = walk(l);
      const eco = TILESET_ECOLOGIES[sectorTileset(l.theme as SectorTheme, l.seed, l.depth)];
      if (!eco) throw new Error('no ecology');
      const front = new Set(roleSpecies(eco, 'front').map((s) => s.id));
      const ranged = new Set(roleSpecies(eco, 'ranged').map((s) => s.id));
      const at = (s: Spawn) => {
        const [x, y] = cellOf(s.x, s.z);
        return d[y * l.w + x] as number;
      };
      for (const [, m] of packsOf(l)) {
        const room = m[0]?.room ?? -1;
        if (isAnchor(l, room) || roomKind(l, room) === 'elite' || roomKind(l, room) === 'boss') continue;
        const f = m.filter((s) => !s.elite && front.has(s.species ?? ''));
        const r = m.filter((s) => !s.elite && ranged.has(s.species ?? ''));
        if (f.length === 0 || r.length === 0) continue;
        expect(mean(r.map(at))).toBeGreaterThanOrEqual(mean(f.map(at)));
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

// ---------------------------------------------------------------- sites

describe('Sites by map logic', () => {
  test('Route is guarded', () => {
    for (const l of SAMPLE.slice(0, 30)) {
      const start = l.rooms.find((r) => r.kind === 'start');
      const exit = l.rooms.find((r) => r.kind === 'exit');
      if (!start || !exit) throw new Error('rooms');
      const path = routeRooms(l.rooms.length, l.links, start.id, exit.id);
      expect(path.length).toBeGreaterThanOrEqual(2);
      for (const id of path) {
        if (id === start.id || id === exit.id) continue;
        const r = l.rooms.find((o) => o.id === id);
        if (!r) continue;
        const c = hexToWorld(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2));
        if (dist(c, l.start) <= 20) continue;
        expect(
          l.spawns.some((s) => s.room === id),
          `room ${id}`,
        ).toBe(true);
      }
    }
  });

  test('Corridor blockers', () => {
    const l = buildLevel('tenement', 7, 0);
    const corridors = new Set(l.rooms.filter((r) => r.kind === 'corridor').map((r) => r.id));
    expect(l.spawns.some((s) => corridors.has(s.room))).toBe(true);
  });

  test('Exit watch', () => {
    let watched = 0;
    for (const l of SAMPLE) {
      const exit = l.rooms.find((r) => r.kind === 'exit');
      const inExit = l.spawns.filter((s) => s.room === exit?.id);
      for (const s of inExit) expect(dist(s, l.exit)).toBeGreaterThanOrEqual(4 - 0.3);
      if (inExit.length > 0) watched++;
    }
    expect(watched).toBeGreaterThan(0);
  });
});

describe('Room capacity and pack spacing', () => {
  test('Large chambers hold spaced packs', () => {
    for (const l of SAMPLE.slice(0, 30)) {
      const byRoom = new Map<number, { x: number; z: number }[]>();
      for (const [, m] of packsOf(l)) {
        const c = { x: mean(m.map((s) => s.x)), z: mean(m.map((s) => s.z)) };
        const room = m[0]?.room ?? -1;
        byRoom.set(room, [...(byRoom.get(room) ?? []), c]);
      }
      for (const [, cs] of byRoom)
        for (let i = 0; i < cs.length; i++)
          for (let j = i + 1; j < cs.length; j++)
            expect(
              dist(cs[i] as { x: number; z: number }, cs[j] as { x: number; z: number }),
            ).toBeGreaterThanOrEqual(5);
    }
  });

  test('Capacity per room', () => {
    for (const l of SAMPLE.slice(0, 30)) {
      const packs = packsOf(l);
      for (const r of l.rooms.filter((o) => o.kind === 'combat' && o.w * o.h < 70)) {
        const n = [...packs.values()].filter((m) => m[0]?.room === r.id).length;
        expect(n).toBeLessThanOrEqual(1);
      }
    }
  });
});

// ---------------------------------------------------------------- tileset and species

describe('Enemies match their tileset', () => {
  test('Same tileset as the view', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const level = { theme: c.theme, seed: c.seed, depth: c.depth } as Level;
        expect(sectorTileset(c.theme, c.seed, c.depth)).toBe(resolveTileset(level).id);
      }),
      { numRuns: 200, seed: 5 },
    );
  });

  test('Species from the roster', () => {
    for (const seed of [1, 3, 7]) {
      const l = buildLevel('tenement', seed, 0);
      const eco = TILESET_ECOLOGIES[sectorTileset('tenement', l.seed, 0)];
      if (!eco) throw new Error('no ecology');
      const ids = new Set([...eco.swarm, ...eco.core, ...eco.heavy, ...eco.elite, eco.boss].map((s) => s.id));
      if ((Math.abs(l.seed) & 1) === 1) expect(eco.tilesetId).toBe('corroded_noir');
      for (const s of l.spawns) {
        expect(ids.has(s.species ?? '')).toBe(true);
        expect(s.kind).toBe(species(s).baseKind);
      }
    }
    const f = buildLevel('foundry', 2, 0);
    const want = (Math.abs(f.seed) & 1) === 0 ? 'Ferro_' : 'Scanline_';
    for (const s of f.spawns) expect(s.species?.startsWith(want)).toBe(true);
  });

  test('Tiers by role', () => {
    for (const l of SAMPLE) {
      for (const s of l.spawns) {
        const kind = roomKind(l, s.room);
        const sp = species(s);
        if (s.kind === 'understudy') {
          expect(kind).toBe('boss');
          expect(sp.tier).toBe('boss');
        }
        if (s.elite && !isAnchor(l, s.room) && kind !== 'boss') expect(sp.tier).toBe('elite');
      }
      if (l.theme === 'foundry') expect(l.spawns.filter((s) => s.kind === 'understudy')).toHaveLength(1);
    }
  });
});

describe('Species health for ordinary enemies', () => {
  test('Swarm and heavy health', () => {
    const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
    const mite = speciesById('Noir_mite');
    const jug = speciesById('Noir_juggernaut');
    expect([mite?.baseKind, mite?.hpMult, jug?.baseKind, jug?.hpMult]).toEqual([
      'runner',
      0.22,
      'enforcer',
      2.4,
    ]);
    const a = spawnEnemy(sim, 'runner', 5, 5, { pack: 1, elite: false, level: 1, hpMult: mite?.hpMult });
    const b = spawnEnemy(sim, 'enforcer', 8, 8, { pack: 2, elite: false, level: 1, hpMult: jug?.hpMult });
    expect(a.get(Health)?.max).toBe(Math.max(1, Math.round(ENEMY_STATS.runner.hp * 0.22)));
    expect(b.get(Health)?.max).toBe(Math.round(ENEMY_STATS.enforcer.hp * 2.4));
    destroySim(sim);
  });

  test('a sector spawns its enemies with species health, elites with elite health', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    const level = sim.level;
    const want = level.spawns
      .map((s) => {
        const base = ENEMY_STATS[s.kind].hp * (s.elite ? 2.6 : 1);
        return Math.max(1, Math.round(Math.round(base) * (s.elite ? 1 : species(s).hpMult)));
      })
      .sort((x, y) => x - y);
    const got = [...sim.world.query(Enemy)].map((e) => e.get(Health)?.max ?? 0).sort((x, y) => x - y);
    expect(got).toEqual(want);
    destroySim(sim);
  });
});

// ---------------------------------------------------------------- streams and determinism

describe('Placement keeps other streams', () => {
  test('Layout unchanged (hashes pinned before the placement change)', () => {
    const before: Record<string, string> = {
      'tenement/7/0': '75f8d397', // growing-sectors: side 170; updated for Collex-p5pw PROP_RULES breakable flags
      'foundry/7/0': 'c1b9c14a', // side 180
      'stacks/7/6': '9b311344', // capped side 196
      'stacks/11/5': 'bce48583',
    };
    for (const [name, hash] of Object.entries(before)) {
      const [t, s, d] = name.split('/');
      const l = buildLevel(t as SectorTheme, Number(s), Number(d));
      expect(hashLevel({ ...l, spawns: [] }), name).toBe(hash);
    }
  });

  test('Same seed, same spawns', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        expect(levelOf(c).spawns).toEqual(levelOf(c).spawns);
      }),
      { numRuns: 10, seed: 9 },
    );
  });
});

describe('first pack in a generated sector', () => {
  test('Tileset ids', () => {
    expect(Object.keys(TILESET_ECOLOGIES).sort()).toEqual(
      [
        'corroded_noir',
        'subdeck_media',
        'cyanotype_vault',
        'sodium_lightbox',
        'ferrofluid_forge',
        'amber_dew',
        'bloom_gallery',
        'triptych_monolith',
        'polarized_prism',
        'white_void',
        'schematic_vellum',
        'frost_monolith',
        'splintered_web',
        'astrolabe_abyss',
        'synaptic_cortex',
        'wet_room_finale',
      ].sort(),
    );
  });
  test.each(['foundry', 'tenement', 'stacks'] as const)('boss or elite room pack in %s', (theme) => {
    const levels = SAMPLE.filter((l) => l.theme === theme);
    expect(levels.length).toBeGreaterThan(0);
    for (const level of levels) {
      const room = level.rooms.find((r) => r.kind === (theme === 'foundry' ? 'boss' : 'elite'));
      expect(room).toBeDefined();
      const members = level.spawns.filter((s) => s.room === room?.id);
      expect(members).toEqual(packsOf(level).values().next().value);
      const leaders = members.filter((s) => s.elite);
      const escorts = members.filter((s) => !s.elite);
      const roster = TILESET_ECOLOGIES[sectorTileset(theme, level.seed, level.depth)];
      if (!roster) throw new Error('missing tileset');
      if (theme === 'foundry') {
        expect(leaders).toMatchObject([{ kind: 'understudy', species: roster.boss.id }]);
        expect([3, 4]).toContain(escorts.length);
        for (const s of escorts) expect(['enforcer', 'standin']).toContain(s.kind);
      } else {
        expect([1, 2]).toContain(leaders.length);
        for (const s of leaders) expect(roster.elite.map((sp) => sp.id)).toContain(s.species);
        expect(escorts.length).toBeGreaterThanOrEqual(4);
      }
    }
  });
});
