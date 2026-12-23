import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { worldToHex } from '../../../src/sim/hex';
import { generateSector, sectorParams } from '../../../src/sim/level/generate';
import {
  buildLevel,
  buildSector,
  hashLevel,
  isFloor,
  LevelGenError,
  PLACE_NAMES,
  validateLevel,
} from '../../../src/sim/level/index';
import type { Level } from '../../../src/sim/level/schema';
import { LevelSchema, Surface, Tile } from '../../../src/sim/level/schema';
import { ANCHORS, PROP_CHARS, SURFACE_CHARS, templateSize } from '../../../src/sim/level/templates';
import {
  BUILD_136_DENSITY_PER_100,
  MAX_LIGHTS,
  MAX_SPAWNS,
  PALETTE,
  STACKS_SCALING,
} from '../../../src/sim/level/tuning';
import { levelStats, levelToAscii } from './ascii';

const SECTORS = ['tenement', 'foundry', 'stacks'] as const;
const GOLDEN = fileURLToPath(new URL('../../golden/levels.json', import.meta.url));
const GOLDEN_CASES: [string, Parameters<typeof buildLevel>][] = [
  ['tenement/7/0', ['tenement', 7, 0]],
  ['foundry/7/0', ['foundry', 7, 0]],
  ['stacks/7/1', ['stacks', 7, 1]],
  ['stacks/7/6', ['stacks', 7, 6]],
  ['hub', ['hub', 7, 0]],
  // One hash per fixed hub map (spec hub-maps: each sector has its own hand-built layout).
  ['hub/1', ['hub', 7, 1]],
  ['hub/2', ['hub', 7, 2]],
  ['hub/3', ['hub', 7, 3]],
  ['hub/4', ['hub', 7, 4]],
  ['reference', ['reference', 7, 0]],
];

const cell = (x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return [col, row] as const;
};

const built = new Map<string, Level>();
/** `buildLevel` for fixed arguments, built once per file. Tests only read the result. */
function shared(...args: Parameters<typeof buildLevel>): Level {
  const key = args.join('/');
  let level = built.get(key);
  if (!level) {
    level = buildLevel(...args);
    built.set(key, level);
  }
  return level;
}

describe('Levels are validated data', () => {
  test('Hub passes the schema', () => {
    for (let depth = 0; depth < 5; depth++) {
      const hub = shared('hub', 7, depth);
      if (depth === 0) expect([hub.w, hub.h]).toEqual([48, 36]);
      assert(LevelSchema.safeParse(hub).success, `depth ${depth}: LevelSchema.safeParse(hub).success`);
      expect(validateLevel(hub)).toEqual({ ok: true, errors: [] });
      const kinds = hub.stations.map((s) => s.kind).sort();
      expect(kinds).toEqual(['dubbing', 'gaffer', 'gate', 'merchant', 'proptable', 'supervisor', 'vending']);
      expect(hub.spawns).toHaveLength(0);
      expect(hub.exit).toEqual(hub.start);
      expect(hub.rooms.length).toBeGreaterThan(0);
    }
  });

  test('hub stations have 2 m of free floor in front and are spread out', () => {
    for (let depth = 0; depth < 5; depth++) {
      const hub = shared('hub', 7, depth);
      const solid = new Set(
        hub.props
          .filter((p) => p.solid)
          .map((p) => {
            const { col, row } = worldToHex(p.x, p.z);
            return `${col},${row}`;
          }),
      );
      for (const s of hub.stations) {
        const [cx, cy] = cell(s.x, s.z);
        const dx = Math.round(Math.sin((s.rot * Math.PI) / 2));
        const dy = Math.round(Math.cos((s.rot * Math.PI) / 2));
        for (let k = 1; k <= 2; k++) {
          const x = cx + dx * k;
          const y = cy + dy * k;
          expect(isFloor(hub, x, y), `depth ${depth} ${s.kind} front ${k}`).toBe(true);
          expect(solid.has(`${x},${y}`), `depth ${depth} ${s.kind} front ${k} blocked`).toBe(false);
        }
      }
      for (const a of hub.stations)
        for (const b of hub.stations)
          if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(6);
    }
  });

  test('reference arena is open, lit in the palette and has no spawns', () => {
    const ref = shared('reference', 7, 0);
    assert(validateLevel(ref).ok, 'should hold: validateLevel(ref).ok');
    expect(ref.w).toBe(24);
    expect(ref.spawns).toHaveLength(0);
    expect(ref.lights.length).toBeGreaterThanOrEqual(5);
    expect(new Set(ref.lights.map((l) => l.flicker)).size).toBeGreaterThanOrEqual(4);
    const startCell = worldToHex(ref.start.x, ref.start.z);
    expect(startCell.col).toBeGreaterThanOrEqual(11);
    expect(startCell.col).toBeLessThanOrEqual(12);
    expect(startCell.row).toBeGreaterThanOrEqual(11);
    expect(startCell.row).toBeLessThanOrEqual(12);
    assert(
      isFloor(ref, startCell.col, startCell.row),
      'should hold: isFloor(ref, startCell.col, startCell.row)',
    );
    expect(ref.surface.filter((s) => s === Surface.ASPHALT).length).toBe(22 * 22);
  });

  test('Malformed level is rejected', () => {
    const level = shared('reference', 7, 0);
    assert(
      !validateLevel({ ...level, tiles: level.tiles.slice(1) }).ok,
      'should not hold: validateLevel({ ...level, tiles: level.tiles.slice(1) }).ok',
    );
    assert(
      !validateLevel({ ...level, surface: level.surface.slice(3) }).ok,
      'should not hold: validateLevel({ ...level, surface: level.surface.slice(3) }).ok',
    );
    const holed = [...level.tiles];
    holed[0] = Tile.VOID;
    holed[1 * level.w + 1] = Tile.FLOOR;
    holed[1 * level.w] = Tile.VOID;
    expect(validateLevel({ ...level, tiles: holed }).errors.join()).toMatch(/touches void/);
    assert(
      !validateLevel({ ...level, start: { x: 0.5, z: 0.5 } }).ok,
      'should not hold: validateLevel({ ...level, start: { x: 0.5, z: 0.5 } }).ok',
    );
    const props = [
      ...level.props,
      { kind: 'crate' as const, x: 12.5, z: 12.5, rot: 0, solid: true, breakable: true },
    ];
    expect(validateLevel({ ...level, start: { x: 12.5, z: 12.5 }, props }).errors.join()).toMatch(
      /solid prop on start/,
    );
  });

  test('anchor templates are well formed', () => {
    for (const theme of SECTORS)
      for (const t of ANCHORS[theme]) {
        const { w, h } = templateSize(t);
        expect(
          t.rows.every((r) => r.length === w),
          t.name,
        ).toBe(true);
        const centre = t.rows[Math.floor(h / 2)]?.[Math.floor(w / 2)] ?? '#';
        expect('.eE1234'.includes(centre) || centre in SURFACE_CHARS, `${t.name} centre`).toBe(true);
        for (const row of t.rows)
          for (const ch of row) {
            const li = '1234'.indexOf(ch);
            if (li >= 0) expect(t.lights[li], `${t.name} light ${ch}`).toBeDefined();
            else
              expect(
                '.#eE'.includes(ch) || ch in SURFACE_CHARS || ch in PROP_CHARS,
                `${t.name} '${ch}'`,
              ).toBe(true);
          }
      }
  });
});

describe('Deterministic sector generation', () => {
  test.each(SECTORS)(
    'fifty %s seeds vary the layout, protect the start and guard the exit',
    (theme) => {
      const layouts = new Set<string>();
      for (let seed = 1; seed <= 50; seed++) {
        const level = generateSector(theme, seed, 1);
        layouts.add(JSON.stringify(level.tiles));
        const start = level.rooms.find((r) => r.kind === 'start'),
          exit = level.rooms.find((r) => r.kind === 'exit');
        if (!start || !exit) throw new Error('Missing start or exit');
        const guarded = level.rooms.some(
          (r) =>
            (r.kind === 'elite' || r.kind === 'boss') &&
            level.links.some((pair) => pair.includes(r.id) && pair.includes(exit.id)),
        );
        expect(guarded).toBe(true);
        expect(
          level.spawns.every(
            (s) => s.room !== start.id && Math.hypot(s.x - level.start.x, s.z - level.start.z) >= 8,
          ),
        ).toBe(true);
      }
      expect(layouts.size).toBeGreaterThan(1);
    },
    30000,
  );
  test('Same seed, same level', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SECTORS),
        fc.integer(),
        fc.integer({ min: 0, max: 12 }),
        (theme, seed, depth) => {
          expect(generateSector(theme, seed, depth)).toEqual(generateSector(theme, seed, depth));
        },
      ),
      { numRuns: 15 },
    );
  });

  test('Golden hashes', () => {
    const actual: Record<string, string> = {};
    for (const [name, args] of GOLDEN_CASES) actual[name] = hashLevel(shared(...args));
    if (process.env.UPDATE_GOLDEN === '1') writeFileSync(GOLDEN, `${JSON.stringify(actual, null, 2)}\n`);
    const stored = JSON.parse(readFileSync(GOLDEN, 'utf8')) as Record<string, string>;
    expect(actual).toEqual(stored);
  });

  test('hashLevel is 8 hex digits and changes with content', () => {
    const a = shared('reference', 7, 0);
    expect(hashLevel(a)).toMatch(/^[0-9a-f]{8}$/);
    expect(hashLevel({ ...a, seed: 8 })).not.toBe(hashLevel(a));
  });
});

describe('Every seed yields a valid sector', () => {
  for (const theme of SECTORS) {
    test(`Property test over seeds: ${theme}`, () => {
      // Only Stacks uses the depth, so some runs repeat a sector that has already passed.
      const passed = new Set<string>();
      fc.assert(
        fc.property(fc.integer(), fc.integer({ min: 0, max: 14 }), (seed, depth) => {
          const used = theme === 'stacks' ? depth : 0;
          const key = `${seed}/${used}`;
          if (passed.has(key)) return;
          const level = buildLevel(theme, seed, used);
          const v = validateLevel(level);
          if (!v.ok) throw new Error(`${theme} ${seed}: ${v.errors.slice(0, 3).join('; ')}`);
          passed.add(key);
        }),
        { numRuns: 200, seed: 7 },
      );
    }, 90_000);
  }

  test('Failed attempts are replaced', () => {
    const seeds: number[] = [];
    const flaky = (theme: 'tenement' | 'foundry' | 'stacks', seed: number, depth: number) => {
      seeds.push(seed);
      if (seeds.length < 3) throw new LevelGenError('nope');
      if (seeds.length === 3) return { ...generateSector(theme, seed, depth), tiles: [] };
      return generateSector(theme, seed, depth);
    };
    const level = buildSector('tenement', 7, 0, flaky);
    expect(seeds).toHaveLength(4);
    expect(new Set(seeds).size).toBe(4);
    expect(level.seed).toBe(seeds[3]);
    assert(validateLevel(level).ok, 'should hold: validateLevel(level).ok');

    let calls = 0;
    const broken = (theme: 'tenement' | 'foundry' | 'stacks', seed: number, depth: number) => {
      calls++;
      return {
        ...generateSector(theme, seed, depth),
        spawns: [{ kind: 'drone' as const, x: -5, z: -5, pack: 0, room: 0, elite: false }],
      };
    };
    expect(() => buildSector('foundry', 7, 0, broken)).toThrow(/after 20 attempts/);
    expect(calls).toBe(20);
  });
});

describe('Endless floors grow harder', () => {
  // growing-sectors: from Stacks floor 1 the side and the total are fixed (capped side, 600 by
  // median); deeper floors grow harder through pack size and elites, and keep their area target
  test('Deeper is denser', () => {
    for (const seed of [7, 11, 99]) {
      const f1 = shared('stacks', seed, 1);
      const f8 = shared('stacks', seed, 8);
      expect(f8.depth).toBeGreaterThan(f1.depth);
      expect(f8.w).toBe(f1.w);
      let floor = 0;
      for (const t of f8.tiles) if (t === Tile.FLOOR) floor++;
      const target = Math.min(MAX_SPAWNS, Math.ceil((floor / 100) * BUILD_136_DENSITY_PER_100.stacks));
      expect(f8.spawns.length).toBeGreaterThanOrEqual(Math.floor(target * 0.97));
      expect(sectorParams('stacks', 8).packSize[1]).toBeGreaterThan(sectorParams('stacks', 1).packSize[1]);
    }
  });

  test('stacks stop at the capped side, cap spawns and show the staging deeper down', () => {
    const deep = shared('stacks', 7, 30);
    expect(deep.w).toBe(STACKS_SCALING.cappedSize);
    expect(deep.spawns.length).toBeLessThanOrEqual(MAX_SPAWNS);
    const ply = (l: Level) => l.surface.filter((s) => s === Surface.PLYWOOD).length;
    const staged = (l: Level) =>
      l.props.filter((p) => p.kind === 'scaffold' || p.kind === 'plywood_flat').length;
    const shallow = shared('stacks', 7, 1);
    const d8 = shared('stacks', 7, 8);
    expect(ply(d8) / d8.surface.length).toBeGreaterThan(ply(shallow) / shallow.surface.length);
    expect(staged(d8)).toBeGreaterThan(staged(shallow));
  });
});

describe('sector design rules', () => {
  const levels = SECTORS.flatMap((theme) =>
    [1, 2, 3].map((seed) => shared(theme, seed, theme === 'stacks' ? 2 : 0)),
  );

  test('spawn counts, packs and elites per theme', () => {
    for (const l of levels) {
      const packs = new Map<number, typeof l.spawns>();
      for (const s of l.spawns) packs.set(s.pack, [...(packs.get(s.pack) ?? []), s]);
      for (const [, members] of packs) {
        expect(members.length).toBeLessThanOrEqual(16);
        expect(new Set(members.map((m) => m.room)).size).toBe(1);
      }
      const n = l.spawns.length;
      if (l.theme !== 'stacks') expect([n >= 150, n <= 200]).toEqual([true, true]);
      const elites = l.spawns.filter((s) => s.elite).length;
      expect(elites).toBeGreaterThanOrEqual(Math.max(1, Math.floor(packs.size / 6)));
      expect(elites).toBeLessThanOrEqual(packs.size);
    }
  });

  test('foundry boss room holds exactly one understudy right before the exit', () => {
    for (const l of levels.filter((x) => x.theme === 'foundry')) {
      const boss = l.rooms.filter((r) => r.kind === 'boss');
      expect(boss).toHaveLength(1);
      const us = l.spawns.filter((s) => s.kind === 'understudy');
      expect(us).toHaveLength(1);
      assert(us[0]?.elite, 'should hold: us[0]?.elite');
      expect(us[0]?.room).toBe(boss[0]?.id);
      const exit = l.rooms.find((r) => r.kind === 'exit');
      expect(
        l.links.some(
          ([a, c]) => (a === exit?.id && c === boss[0]?.id) || (c === exit?.id && a === boss[0]?.id),
        ),
      ).toBe(true);
    }
  });

  test('props: camera posts, red barrels, crates, telescreens', () => {
    for (const l of levels) {
      const count = (k: string) => l.props.filter((p) => p.kind === k).length;
      expect(count('camera_post')).toBeGreaterThanOrEqual(1);
      assert(
        l.props.filter((p) => p.kind === 'camera_post').every((p) => p.solid && p.breakable),
        "should hold: l.props.filter((p) => p.kind === 'camera_post').every((p) => p.solid && p.breakable)",
      );
      expect(count('barrel_red')).toBeGreaterThanOrEqual(3);
      expect(count('crate')).toBeGreaterThanOrEqual(5);
      expect(count('telescreen')).toBeGreaterThanOrEqual(1);
    }
  });

  test('lights: palette colours, ranges, mixed flicker, cap', () => {
    const colours = new Set<number>(Object.values(PALETTE));
    for (const l of levels) {
      expect(l.lights.length).toBeLessThanOrEqual(MAX_LIGHTS);
      expect(l.lights.length).toBeGreaterThanOrEqual(l.rooms.filter((r) => r.kind !== 'corridor').length);
      for (const li of l.lights) {
        assert(colours.has(li.color), 'should hold: colours.has(li.color)');
        expect(li.y).toBeGreaterThanOrEqual(2.2);
        expect(li.y).toBeLessThanOrEqual(3.5);
        expect(li.radius).toBeGreaterThanOrEqual(5);
        expect(li.radius).toBeLessThanOrEqual(10);
        expect(li.intensity).toBeGreaterThanOrEqual(4);
        expect(li.intensity).toBeLessThanOrEqual(14);
      }
      const bad = l.lights.filter(
        (li) => li.flicker === 'buzz' || li.flicker === 'dying' || li.flicker === 'strobe',
      ).length;
      expect(bad / l.lights.length).toBeGreaterThan(0.15);
      expect(bad / l.lights.length).toBeLessThan(0.55);
    }
  });

  test('zones and surfaces per theme', () => {
    const zones = (t: string) =>
      new Set(levels.filter((l) => l.theme === t).flatMap((l) => l.rooms.map((r) => r.zone)));
    expect([...zones('tenement')]).toEqual(expect.arrayContaining(['street', 'alley', 'tenement']));
    expect([...zones('foundry')]).toEqual(expect.arrayContaining(['foundry', 'vault', 'flooded']));
    for (const l of levels) expect(l.rooms.filter((r) => r.anchor).length).toBeGreaterThanOrEqual(1);
  });

  test('place names', () => {
    expect(PLACE_NAMES).toEqual({
      hub: 'OUTPOST-04',
      tenement: 'TENEMENT ROW',
      foundry: 'FOUNDRY VAULTS',
      stacks: 'THE STACKS',
      reference: 'REFERENCE',
    });
  });

  test('isFloor answers false outside the grid', () => {
    const l = shared('reference', 7, 0);
    assert(!isFloor(l, -1, 3), 'should not hold: isFloor(l, -1, 3)');
    assert(!isFloor(l, 0, 0), 'should not hold: isFloor(l, 0, 0)');
    assert(isFloor(l, 5, 5), 'should hold: isFloor(l, 5, 5)');
    assert(!isFloor(l, 24, 5), 'should not hold: isFloor(l, 24, 5)');
  });
});

test('all sector themes generate valid levels across multiple seeds', () => {
  for (const theme of SECTORS) {
    for (let i = 0; i < 5; i++) {
      const level = buildLevel(theme, 100 + i, theme === 'stacks' ? 10 : 0);
      expect(level.rooms.length, `${theme} seed ${100 + i}`).toBeGreaterThan(0);
      expect(level.w * level.h, `${theme} seed ${100 + i}`).toBeGreaterThan(0);
    }
  }
});

test('level ASCII debug print', () => {
  // LEVEL_ASCII=tenement npx vitest run tests/unit/level/level.test.ts -t ASCII
  const which = process.env.LEVEL_ASCII;
  for (const [name, args] of GOLDEN_CASES) {
    const level = shared(...args);
    const art = levelToAscii(level);
    expect(art.split('\n')).toHaveLength(level.h);
    if (which && name.startsWith(which)) console.log(`${name} ${JSON.stringify(levelStats(level))}\n${art}`);
  }
});
