import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { resolveTileset } from '../../../src/game/view/level/tilesets';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { HEX_DIRS, worldToHex } from '../../../src/sim/hex';
import { buildLevel, HUB_DEFS, isFloor, placeName, validateLevel } from '../../../src/sim/level';
import { LevelSchema, Tile } from '../../../src/sim/level/schema';
import { PALETTE } from '../../../src/sim/level/tuning';
import type { SaveData } from '../../../src/sim/sim';
import { step } from '../../../src/sim/step';
import { must } from '../../../src/sim/systems/internal';
import { Inventory, Run } from '../../../src/sim/traits';

const EXPECTED_STATIONS = ['dubbing', 'gaffer', 'gate', 'merchant', 'proptable', 'supervisor', 'vending'];

function walkableReach(level: ReturnType<typeof buildLevel>) {
  const { w, h, tiles } = level;
  const solid = new Uint8Array(w * h);
  for (const p of level.props) {
    if (!p.solid) continue;
    const { col, row } = worldToHex(p.x, p.z);
    solid[row * w + col] = 1;
  }
  const visited = new Uint8Array(w * h);
  const queue: number[] = [];
  const startCell = worldToHex(level.start.x, level.start.z);
  const sIdx = startCell.row * w + startCell.col;
  visited[sIdx] = 1;
  queue.push(sIdx);
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head] as number;
    const cx = c % w;
    const cy = (c - cx) / w;
    const dirs = HEX_DIRS[cy & 1] as readonly (readonly [number, number])[];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (tiles[n] !== Tile.FLOOR || solid[n] || visited[n]) continue;
      visited[n] = 1;
      queue.push(n);
    }
  }
  return { visited, solid };
}

describe('Five fixed hub maps', () => {
  test('Same hub for every seed', () => {
    for (let depth = 0; depth < HUB_DEFS.length; depth++) {
      const a = buildLevel('hub', 7, depth);
      const b = buildLevel('hub', 99, depth);
      expect(a.tiles).toEqual(b.tiles);
      expect(a.surface).toEqual(b.surface);
      expect(a.props).toEqual(b.props);
      expect(a.stations).toEqual(b.stations);
      expect(a.lights).toEqual(b.lights);
      expect(a.rooms).toEqual(b.rooms);
    }
  });

  test('Five different layouts', () => {
    const grids = HUB_DEFS.map((_, depth) => JSON.stringify(buildLevel('hub', 7, depth).tiles));
    expect(new Set(grids).size).toBe(5);
  });

  test('Size is between 40x30 and 64x48 for every hub', () => {
    for (let depth = 0; depth < HUB_DEFS.length; depth++) {
      const hub = buildLevel('hub', 7, depth);
      expect(hub.w, HUB_DEFS[depth]?.id).toBeGreaterThanOrEqual(40);
      expect(hub.w, HUB_DEFS[depth]?.id).toBeLessThanOrEqual(64);
      expect(hub.h, HUB_DEFS[depth]?.id).toBeGreaterThanOrEqual(30);
      expect(hub.h, HUB_DEFS[depth]?.id).toBeLessThanOrEqual(48);
    }
  });
});

describe('Hub chosen by sector', () => {
  test('Map and tileset agree for every sector and wrap by |depth| mod 5', () => {
    const expectedIds = [
      'projection_sanctuary',
      'hub_foundry',
      'hub_gallery',
      'hub_bleach',
      'hub_collapse',
    ] as const;

    for (let depth = 0; depth < 5; depth++) {
      const hub = buildLevel('hub', 7, depth);
      expect(HUB_DEFS[depth]?.id).toBe(expectedIds[depth]);
      expect(resolveTileset(hub).id).toBe(expectedIds[depth]);
    }

    // Spec example: depth 3 -> hub_bleach
    const bleach = buildLevel('hub', 7, 3);
    expect(resolveTileset(bleach).id).toBe('hub_bleach');
    expect(bleach.tiles).toEqual(buildLevel('hub', 7, 8).tiles);
    expect(buildLevel('hub', 7, -2).tiles).toEqual(buildLevel('hub', 7, 2).tiles);
  });

  test('New game starts in projection_sanctuary', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      expect(sim.level.depth).toBe(0);
      expect(resolveTileset(sim.level).id).toBe('projection_sanctuary');
      expect(sim.level.tiles).toEqual(buildLevel('hub', 7, 0).tiles);
    } finally {
      destroySim(sim);
    }
  });

  test('Later sector: returning to hub after reaching sector III loads hub_gallery', () => {
    const sim = createSim({ seed: 7, scene: 'foundry' });
    try {
      const r = sim.world.get(Run);
      if (!r) throw new Error('missing Run');
      sim.world.set(Run, { ...r, outpost: 2 });
      const a = noActions();
      a.commands.push({ type: 'travel', to: 'hub' });
      step(sim, a);
      expect(sim.level.theme).toBe('hub');
      expect(sim.level.depth).toBe(2);
      expect(resolveTileset(sim.level).id).toBe('hub_gallery');
      expect(sim.level.tiles).toEqual(buildLevel('hub', 7, 2).tiles);
    } finally {
      destroySim(sim);
    }
  });
});

describe('Hub sector when a game starts', () => {
  test('Loading a save: a player who reached sector III reopens in hub_gallery', () => {
    const fresh = createSim({ seed: 7, scene: 'hub' });
    let inventory: NonNullable<ReturnType<typeof fresh.world.get<typeof Inventory>>>;
    try {
      inventory = structuredClone(must(fresh.world.get(Inventory)));
    } finally {
      destroySim(fresh);
    }
    const save: SaveData = {
      v: 2,
      seed: 7,
      inventory,
      run: {
        kills: 40,
        deaths: 1,
        sectorsCleared: 2,
        bestDepth: 0,
        compliance: 0,
        friction: 0,
        fellFor: 0,
        level: 6,
        xp: 10,
      },
    };
    const sim = createSim({ seed: 7, scene: 'hub', save });
    try {
      assert.equal(
        sim.level.depth,
        2,
        'a restored run with 2 sectors cleared must open the hub of sector III',
      );
      expect(resolveTileset(sim.level).id).toBe('hub_gallery');
      expect(sim.level.tiles).toEqual(buildLevel('hub', 7, 2).tiles);
      expect(must(sim.world.get(Run)).depth).toBe(2);
    } finally {
      destroySim(sim);
    }
  });

  test('Forced sector: an explicit depth opens that hub', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 3 });
    try {
      assert.equal(sim.level.depth, 3, 'depth 3 must open the hub of sector IV');
      expect(resolveTileset(sim.level).id).toBe('hub_bleach');
    } finally {
      destroySim(sim);
    }
  });
});

describe('Every hub is a valid, safe level', () => {
  for (let depth = 0; depth < HUB_DEFS.length; depth++) {
    const def = HUB_DEFS[depth];
    if (!def) continue;

    test(`${def.id}: schema, validation, no enemies, exit at start`, () => {
      const hub = buildLevel('hub', 7, depth);
      assert(LevelSchema.safeParse(hub).success, `${def.id} must pass LevelSchema`);
      expect(validateLevel(hub)).toEqual({ ok: true, errors: [] });
      expect(hub.spawns).toHaveLength(0);
      expect(hub.exit).toEqual(hub.start);
    });

    test(`${def.id}: all non-solid floor cells are reachable from start`, () => {
      const hub = buildLevel('hub', 7, depth);
      const { visited, solid } = walkableReach(hub);
      const unreachable: string[] = [];
      for (let y = 0; y < hub.h; y++) {
        for (let x = 0; x < hub.w; x++) {
          const i = y * hub.w + x;
          if (hub.tiles[i] === Tile.FLOOR && !solid[i] && !visited[i]) {
            unreachable.push(`(${x},${y})`);
          }
        }
      }
      expect(unreachable, `${def.id} unreachable floor cells`).toEqual([]);
    });
  }
});

describe('Stations in every hub', () => {
  for (let depth = 0; depth < HUB_DEFS.length; depth++) {
    const def = HUB_DEFS[depth];
    if (!def) continue;

    test(`${def.id}: seven stations, spread out, 2 m free floor in front, lit within 4 cells`, () => {
      const hub = buildLevel('hub', 7, depth);
      const kinds = hub.stations.map((s) => s.kind).sort();
      expect(kinds).toEqual(EXPECTED_STATIONS);

      const solid = new Set(
        hub.props
          .filter((p) => p.solid)
          .map((p) => {
            const { col, row } = worldToHex(p.x, p.z);
            return `${col},${row}`;
          }),
      );

      for (const s of hub.stations) {
        const { col: cx, row: cy } = worldToHex(s.x, s.z);
        const dx = Math.round(Math.sin((s.rot * Math.PI) / 2));
        const dy = Math.round(Math.cos((s.rot * Math.PI) / 2));
        for (let k = 1; k <= 2; k++) {
          const fx = cx + dx * k;
          const fy = cy + dy * k;
          expect(isFloor(hub, fx, fy), `${def.id} ${s.kind} front ${k} (${fx},${fy})`).toBe(true);
          expect(solid.has(`${fx},${fy}`), `${def.id} ${s.kind} front ${k} blocked`).toBe(false);
        }

        // At least one light within 4 cells
        const minLightDist = Math.min(
          ...hub.lights.map((l) => {
            const lc = worldToHex(l.x, l.z);
            return Math.hypot(lc.col - cx, lc.row - cy);
          }),
        );
        expect(minLightDist, `${def.id} ${s.kind} light distance`).toBeLessThanOrEqual(4);
      }

      // Every pair of stations at least 6 cells apart
      for (const a of hub.stations) {
        for (const b of hub.stations) {
          if (a === b) continue;
          const ac = worldToHex(a.x, a.z);
          const bc = worldToHex(b.x, b.z);
          expect(
            Math.hypot(ac.col - bc.col, ac.row - bc.row),
            `${def.id} ${a.kind}-${b.kind} cell distance`,
          ).toBeGreaterThanOrEqual(6);
          expect(
            Math.hypot(a.x - b.x, a.z - b.z),
            `${def.id} ${a.kind}-${b.kind} world distance`,
          ).toBeGreaterThanOrEqual(6);
        }
      }
    });
  }
});

describe('Each hub has its own mood', () => {
  test('Every hub uses only colours from its listed palette', () => {
    for (let depth = 0; depth < HUB_DEFS.length; depth++) {
      const def = HUB_DEFS[depth];
      if (!def) continue;
      const hub = buildLevel('hub', 7, depth);
      const allowed = new Set<number>(def.palette.map((name) => PALETTE[name]));
      expect(hub.lights.length, `${def.id} has lights`).toBeGreaterThan(0);
      for (const l of hub.lights) {
        expect(allowed.has(l.color), `${def.id} light colour 0x${l.color.toString(16)} in palette`).toBe(
          true,
        );
      }
    }
  });

  test('Sanctuary is not an office: fewer than half of lights are cold white tubes', () => {
    const sanctuary = buildLevel('hub', 7, 0);
    const coldWhiteTubes = sanctuary.lights.filter((l) => l.kind === 'tube' && l.color === PALETTE.coldWhite);
    expect(coldWhiteTubes.length).toBeLessThan(sanctuary.lights.length / 2);
  });
});

describe('Each hub announces its own name', () => {
  test('Hub named on arrival: the place name of a hub is the label of its sector', () => {
    for (let depth = 0; depth < 5; depth++) {
      assert.equal(
        placeName('hub', depth),
        HUB_DEFS[depth]?.label,
        `hub at depth ${depth} must carry its own label`,
      );
    }
    assert.equal(new Set([0, 1, 2, 3, 4].map((d) => placeName('hub', d))).size, 5, 'five hubs, five names');
  });

  test('the finale uses the Wet Room label without renaming ordinary Stacks floors', () => {
    assert.equal(placeName('stacks', 0, 'wet_room_finale'), 'SUB-LEVEL 00 // CONDENSER PLENUM');
    assert.equal(placeName('stacks', 3, 'bloom_gallery'), 'THE STACKS // FLOOR 3');
  });

  test('Other places keep their names; the stacks name carries the floor', () => {
    assert.equal(placeName('tenement', 0), 'TENEMENT ROW');
    assert.equal(placeName('foundry', 0), 'FOUNDRY VAULTS');
    assert.equal(placeName('stacks', 3), 'THE STACKS // FLOOR 3');
    assert.equal(placeName('reference', 0), 'REFERENCE');
  });
});
