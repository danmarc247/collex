import { describe, expect, test } from 'vitest';
import { loadRawSave, storeSave } from '../../../src/game/storage';
import { createSim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { INVENTORY_CAPACITY, ITEM_SLOTS, type Item, MAX_STIMS } from '../../../src/sim/items/types';
import { buildLevel, buildSector, hashLevel, LevelGenError } from '../../../src/sim/level';
import { sectorParams } from '../../../src/sim/level/generate';
import { type Level, type Room, Surface, Tile } from '../../../src/sim/level/schema';
import {
  MAX_ATTEMPTS,
  MAX_LIGHTS,
  MAX_SPAWNS,
  SECTOR_PARAMS,
  SPAWN_CLEAR_RADIUS,
} from '../../../src/sim/level/tuning';
import { deriveSeed } from '../../../src/sim/rng';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { enemyMaxHp, hurtPlayer, killEnemy } from '../../../src/sim/systems/combat';
import {
  levelSeed,
  loadLevel,
  nextStop,
  respawn,
  restockLevel,
  restockLevelFor,
  sceneLevel,
  travel,
  vendorStock,
} from '../../../src/sim/systems/flow';
import { Drop, Enemy, Health, Run } from '../../../src/sim/traits';
import { PLAYER } from '../../../src/sim/tuning';
import {
  actions,
  hpOf,
  inv,
  makeSim,
  must,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  runState,
  spawn,
} from '../sim/helpers';

type Sim = ReturnType<typeof makeSim>;
type Guard = ReturnType<typeof guardEntities>[number];

/** Puts the player on the hub gate and lets one step pick the station up. */
function atGate(sim: Sim): void {
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
}

/** Kills the player through the lethal-hit path, outside a command. */
function die(sim: Sim): void {
  hurtPlayer(sim, 1e6, 0, 0, 0, null);
  expect(runState(sim).flow).toBe('dead');
}

/** Enemies of the sector's guard room (the ones that count toward the exit). */
function guardEntities(sim: Sim) {
  return [...sim.enemyExtra].filter(([, ex]) => ex.guard).map(([e]) => e);
}

/**
 * Kills an enemy through the death path. Elites are not hit with a huge blow: their death splashes
 * the enemies around them, which would also kill guards the test wants to keep alive.
 */
function kill(sim: Sim, e: Guard): void {
  killEnemy(sim, e, false);
}

function killGuards(sim: Sim): void {
  for (const e of guardEntities(sim)) kill(sim, e);
}

/** Walks the player onto the exit station and interacts with it. */
function useExit(sim: Sim): void {
  const x = sim.level.exit;
  placePlayer(sim, x.x, x.z);
  step(sim, actions({ interact: true }));
}

/** Spawned enemies of a level that stand in rooms of the given kind. */
function spawnsInRooms(level: Level, kind: Room['kind']) {
  const ids = new Set(level.rooms.filter((r) => r.kind === kind).map((r) => r.id));
  return level.spawns.filter((s) => ids.has(s.room));
}

/** Plywood floor cells outside the hand-built anchor rooms (the only plywood staging can add). */
function stagingPlywood(seed: number, depth: number): number {
  const lv = buildLevel('stacks', levelSeed(seed, 'stacks', depth, 0), depth);
  const anchors = lv.rooms.filter((r) => r.anchor);
  let n = 0;
  for (let i = 0; i < lv.tiles.length; i++) {
    if (lv.tiles[i] !== Tile.FLOOR || lv.surface[i] !== Surface.PLYWOOD) continue;
    const cx = i % lv.w;
    const cy = Math.floor(i / lv.w);
    const inAnchor = anchors.some((r) => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h);
    if (!inAnchor) n++;
  }
  return n;
}

function cameraPostCount(level: Level): number {
  return level.props.filter((p) => p.kind === 'camera_post').length;
}

/** Every item the vendors offer right now. */
function stockItems(sim: Sim): Item[] {
  const s = vendorStock(sim);
  return [...s.merchant, ...s.gaffer, ...s.supervisor].map((e) => e.item);
}

/** Ids of everything the player owns: bag and equipped, sockets included. */
function ownedIds(sim: Sim): number[] {
  const i = inv(sim);
  const ids: number[] = [];
  const add = (it: Item | null) => {
    if (!it) return;
    ids.push(it.id);
    add(it.sockets?.lens ?? null);
    add(it.sockets?.cue ?? null);
  };
  for (const it of i.items) add(it);
  for (const slot of ITEM_SLOTS) add(i.equipped[slot]);
  return ids.sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------------------------

describe('Session loop and scene graph', () => {
  test('Reference values: the travel table and the sector graph hold', () => {
    expect(nextStop('tenement', 0)).toEqual({ scene: 'foundry', depth: 0 });
    expect(nextStop('foundry', 0)).toEqual({ scene: 'hub', depth: 0 });
    expect(nextStop('stacks', 1)).toEqual({ scene: 'stacks', depth: 2 });
    expect(nextStop('stacks', 2)).toEqual({ scene: 'stacks', depth: 3 });

    // Hub to a stacks floor: the given depth, at least 1.
    const hub = makeSim({ scene: 'hub' });
    atGate(hub);
    expect(travel(hub, 'stacks', 0)).toBe(true);
    expect(runState(hub)).toMatchObject({ scene: 'stacks', depth: 1 });

    // Any sector travels straight back to the hub.
    for (const scene of ['tenement', 'foundry', 'stacks'] as const) {
      const sim = makeSim({ scene, depth: scene === 'stacks' ? 2 : 0 });
      expect(travel(sim, 'hub')).toBe(true);
      expect(runState(sim).scene).toBe('hub');
    }

    // Hub travel to the hub is not allowed and changes nothing.
    const again = makeSim({ scene: 'hub' });
    expect(travel(again, 'hub')).toBe(false);
    expect(runState(again).scene).toBe('hub');
  });

  test('Gate to the tenement: the scene is tenement, the player stands at its start and a level event is emitted', () => {
    const sim = makeSim({ scene: 'hub' });
    atGate(sim);
    step(sim, actions({ commands: [{ type: 'travel', to: 'tenement' }] }));
    expect(runState(sim).scene).toBe('tenement');
    expect(playerPos(sim)).toMatchObject({ x: sim.level.start.x, z: sim.level.start.z });
    expect(sim.events.some((e) => e.type === 'level' && e.scene === 'tenement')).toBe(true);
  });

  test('Gate needs presence: a travel to the foundry 5 m from the gate does nothing', () => {
    const sim = makeSim({ scene: 'hub' });
    const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
    placePlayer(sim, gate.x + 5, gate.z);
    step(sim, actions({ commands: [{ type: 'travel', to: 'foundry' }] }));
    expect(runState(sim).scene).toBe('hub');
    expect(sim.events.filter((e) => e.type === 'level')).toHaveLength(0);
  });

  test('Tenement leads to the foundry: the scene is foundry at depth 0 and sectors cleared rose by 1', () => {
    const sim = makeSim({ scene: 'tenement' });
    killGuards(sim);
    useExit(sim);
    expect(runState(sim)).toMatchObject({ scene: 'foundry', depth: 0, sectorsCleared: 1 });
  });

  test('Foundry leads home: the scene is hub and sectors cleared rose by 1', () => {
    const sim = makeSim({ scene: 'foundry' });
    killGuards(sim);
    useExit(sim);
    expect(runState(sim)).toMatchObject({ scene: 'hub', sectorsCleared: 1 });
  });

  test('Stacks descend: the exit of stacks floor 2 leads to the stacks at depth 3', () => {
    const sim = makeSim({ scene: 'stacks', depth: 2 });
    killGuards(sim);
    useExit(sim);
    expect(runState(sim)).toMatchObject({ scene: 'stacks', depth: 3 });
  });

  test('Leaving early: a travel to the hub from a sector with the exit closed leaves sectors cleared unchanged', () => {
    const sim = makeSim({ scene: 'tenement' });
    expect(runState(sim).exitOpen).toBe(false);
    step(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    expect(runState(sim)).toMatchObject({ scene: 'hub', sectorsCleared: 0 });
  });
});

describe('Exit opens when the guards are dead', () => {
  test('Reference values: Stacks elite room holds 4 or more enemies with 1 to 2 elite leaders of enforcer or heretic', () => {
    for (const seed of [1, 2, 4, 5, 7]) {
      const level = buildLevel('stacks', levelSeed(seed, 'stacks', 0, 0), 0);
      const guards = spawnsInRooms(level, 'elite');
      expect(guards.length).toBeGreaterThanOrEqual(4);
      const leaders = guards.filter((s) => s.elite);
      expect(leaders.length).toBeGreaterThanOrEqual(1);
      expect(leaders.length).toBeLessThanOrEqual(2);
      for (const l of leaders) expect(['enforcer', 'heretic']).toContain(l.kind);
    }
  });

  test('Reference values: Tenement Row elite room holds 5 to 12 enemies with elite leaders of enforcer or heretic', () => {
    for (const seed of [3, 7]) {
      const level = buildLevel('tenement', levelSeed(seed, 'tenement', 0, 0), 0);
      const guards = spawnsInRooms(level, 'elite');
      expect(guards.length).toBeGreaterThanOrEqual(5);
      expect(guards.length).toBeLessThanOrEqual(12);
      for (const l of guards.filter((s) => s.elite)) expect(['enforcer', 'heretic']).toContain(l.kind);
    }
  });

  test('Reference values: Foundry Vaults boss room escorts are 3 to 4 enforcers or stand-ins', () => {
    for (const seed of [3, 7]) {
      const level = buildLevel('foundry', levelSeed(seed, 'foundry', 0, 0), 0);
      const escorts = spawnsInRooms(level, 'boss').filter((s) => !(s.kind === 'understudy' && s.elite));
      expect(escorts.length).toBeGreaterThanOrEqual(3);
      expect(escorts.length).toBeLessThanOrEqual(4);
      for (const e of escorts) expect(['enforcer', 'standin']).toContain(e.kind);
    }
  });

  test('Exit opens: the exit opens and an exitOpen event is emitted in the step the last guard dies', () => {
    const sim = makeSim({ scene: 'tenement' });
    const guards = guardEntities(sim);
    expect(guards.length).toBeGreaterThan(0);
    expect(runState(sim).exitOpen).toBe(false);
    for (const e of guards.slice(0, -1)) kill(sim, e);
    expect(runState(sim).exitOpen).toBe(false);
    kill(sim, must(guards.at(-1)));
    expect(runState(sim).exitOpen).toBe(true);
    const opened = sim.events.filter((e) => e.type === 'exitOpen');
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ x: sim.level.exit.x, z: sim.level.exit.z });
  });

  test('Others do not count: with every enemy but one guard dead the exit stays closed', () => {
    const sim = makeSim({ scene: 'tenement' });
    const keep = must(guardEntities(sim).at(-1));
    for (const e of [...sim.world.query(Enemy)]) if (e !== keep) kill(sim, e);
    expect(runState(sim).exitOpen).toBe(false);
    expect(sim.events.filter((e) => e.type === 'exitOpen')).toHaveLength(0);
  });

  test('Closed exit does nothing: interacting at a closed exit leaves the scene unchanged', () => {
    const sim = makeSim({ scene: 'tenement' });
    useExit(sim);
    expect(runState(sim)).toMatchObject({ scene: 'tenement', sectorsCleared: 0 });
  });

  test('Hub has no exit: the exit is not open and no exitOpen event is emitted', () => {
    const sim = makeSim({ scene: 'hub' });
    step(sim, actions());
    expect(runState(sim).exitOpen).toBe(false);
    expect(sim.events.filter((e) => e.type === 'exitOpen')).toHaveLength(0);
  });
});

describe('Level seeds and repeatability', () => {
  test('Reference values: level seeds are derived from the scene, depth and sectors cleared', () => {
    expect(levelSeed(7, 'tenement', 0, 0)).toBe(deriveSeed(7, 'tenement:0:0'));
    expect(levelSeed(7, 'tenement', 0, 1)).toBe(deriveSeed(7, 'tenement:0:1'));
    expect(levelSeed(7, 'stacks', 3, 2)).toBe(deriveSeed(7, 'stacks:3:2'));
  });

  test('Same state, same level: both levels are deeply equal', () => {
    const a = buildLevel('tenement', levelSeed(7, 'tenement', 0, 0), 0);
    const b = buildLevel('tenement', levelSeed(7, 'tenement', 0, 0), 0);
    expect(b).toEqual(a);
  });

  test('Clearing changes the next layout: the tenement at 0 and at 1 cleared sectors differ', () => {
    const at0 = buildLevel('tenement', levelSeed(7, 'tenement', 0, 0), 0);
    const at1 = buildLevel('tenement', levelSeed(7, 'tenement', 0, 1), 0);
    expect(hashLevel(at1)).not.toBe(hashLevel(at0));
  });

  test('Death keeps the layout: the level hash of the tenement at 0 cleared is equal after a death', () => {
    const sim = makeSim({ scene: 'tenement' });
    const before = hashLevel(sim.level);
    die(sim);
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    atGate(sim);
    step(sim, actions({ commands: [{ type: 'travel', to: 'tenement' }] }));
    expect(runState(sim).scene).toBe('tenement');
    expect(runState(sim).sectorsCleared).toBe(0);
    expect(hashLevel(sim.level)).toBe(before);
  });

  test('Hub is fixed: the hub built with two different seeds has equal tiles, props and stations', () => {
    const a = buildLevel('hub', 1, 0);
    const b = buildLevel('hub', 4242, 0);
    expect(b.tiles).toEqual(a.tiles);
    expect(b.props).toEqual(a.props);
    expect(b.stations).toEqual(a.stations);
  });
});

describe('Sector parameters', () => {
  test('Parameter rows: pack sizes and enemy levels match the table', () => {
    expect(sectorParams('tenement', 0).packSize).toEqual([6, 12]);
    expect(sectorParams('foundry', 0).packSize).toEqual([7, 14]);
    expect(sectorParams('stacks', 0).packSize).toEqual([6, 12]);
    expect(sceneLevel('tenement', 0)).toBe(1);
    expect(sceneLevel('foundry', 0)).toBe(3);
    expect(sceneLevel('stacks', 0)).toBe(2);
  });

  test('Parameter rows: grid sides and spawn totals match the table', () => {
    expect(sectorParams('tenement', 0).size).toBe(170);
    expect(sectorParams('tenement', 0).spawnTotal).toEqual([165, 185]);
    expect(sectorParams('foundry', 0).size).toBe(180);
    expect(sectorParams('foundry', 0).spawnTotal).toEqual([180, 198]);
    expect(sectorParams('stacks', 0).size).toBe(186);
    expect(sectorParams('stacks', 0).spawnTotal).toEqual([240, 300]);
  });

  test('Caps: any level holds at most 600 spawns and 420 lights', () => {
    expect(MAX_SPAWNS).toBe(600);
    expect(MAX_LIGHTS).toBe(420);
    const lv = buildLevel('tenement', levelSeed(7, 'tenement', 0, 0), 0);
    expect(lv.spawns.length).toBeLessThanOrEqual(600);
    expect(lv.lights.length).toBeLessThanOrEqual(420);
  });

  test('Caps: no spawn lies closer than 8 m to the start', () => {
    expect(SPAWN_CLEAR_RADIUS).toBe(8);
    for (const [scene, depth] of [
      ['tenement', 0],
      ['foundry', 0],
      ['stacks', 1],
    ] as const) {
      const lv = buildLevel(scene, levelSeed(7, scene, depth, 0), depth);
      for (const s of lv.spawns) {
        expect(Math.hypot(s.x - lv.start.x, s.z - lv.start.z)).toBeGreaterThanOrEqual(SPAWN_CLEAR_RADIUS);
      }
    }
  });

  test('Foundry has a boss: its boss room holds exactly one Understudy flagged elite', () => {
    for (const seed of [3, 7]) {
      const level = buildLevel('foundry', levelSeed(seed, 'foundry', 0, 0), 0);
      const bossSpawns = spawnsInRooms(level, 'boss');
      expect(bossSpawns.filter((s) => s.kind === 'understudy' && s.elite)).toHaveLength(1);
    }
  });

  test('Camera posts: the generator draws 2 to 5 posts for every sector', () => {
    for (const theme of ['tenement', 'foundry', 'stacks'] as const) {
      expect(SECTOR_PARAMS[theme].cameraPosts).toEqual([2, 5]);
    }
  });

  test('Camera posts: a generated sector holds 2 to 9 camera posts in all (2 to 5 drawn, more from clutter and templates)', () => {
    for (const seed of [1, 3, 7]) {
      for (const theme of ['tenement', 'foundry', 'stacks'] as const) {
        const posts = cameraPostCount(buildLevel(theme, levelSeed(seed, theme, 0, 0), 0));
        expect(posts).toBeGreaterThanOrEqual(2);
        expect(posts).toBeLessThanOrEqual(9);
      }
    }
  });

  test('Retry limit: when 20 attempts fail validation, generation throws instead of returning an invalid level', () => {
    let calls = 0;
    const failing = () => {
      calls++;
      throw new LevelGenError('forced failure');
    };
    expect(MAX_ATTEMPTS).toBe(20);
    expect(() => buildSector('tenement', 7, 0, failing)).toThrow(/level generation failed after 20 attempts/);
    expect(calls).toBe(20);
  });
});

describe('Endless depth scaling in the Stacks', () => {
  const FLOORS = [1, 2, 4, 8, 11, 20] as const;

  test('Floor table: pack sizes and enemy levels match for floors 1, 2, 4, 8, 11 and 20', () => {
    const packs = [
      [6, 12],
      [6, 13],
      [6, 14],
      [6, 16],
      [6, 16],
      [6, 16],
    ];
    const levels = [3, 4, 7, 12, 15, 26];
    FLOORS.forEach((d, i) => {
      expect(sectorParams('stacks', d).packSize).toEqual(packs[i]);
      expect(sceneLevel('stacks', d)).toBe(levels[i]);
    });
  });

  test('Floor table: grid sides and spawn ranges match for floors 1, 2, 4, 8, 11 and 20', () => {
    const sides = [196, 196, 196, 196, 196, 196];
    const spawns = [
      [240, 300],
      [290, 350],
      [340, 400],
      [440, 500],
      [490, 550],
      [590, 600],
    ];
    FLOORS.forEach((d, i) => {
      expect(sectorParams('stacks', d).size).toBe(sides[i]);
      expect(sectorParams('stacks', d).spawnTotal).toEqual(spawns[i]);
    });
  });

  // growing-sectors: from floor 1 the Stacks keep the capped side and about 600 spawns; floor 0 is smaller
  test('Deeper is denser: floor 8 has higher spawn targets and enemy level than floor 1 at the same grid size', () => {
    const f0 = buildLevel('stacks', levelSeed(7, 'stacks', 0, 0), 0);
    const f1 = buildLevel('stacks', levelSeed(7, 'stacks', 1, 0), 1);
    const f8 = buildLevel('stacks', levelSeed(7, 'stacks', 8, 0), 8);
    expect(f8.w).toBeGreaterThan(f0.w);
    expect(f8.w).toBe(f1.w);
    expect(f1.w).toBe(196);
    expect(sectorParams('stacks', 1).spawnTotal).toEqual([240, 300]);
    expect(sectorParams('stacks', 8).spawnTotal).toEqual([440, 500]);
    expect(f8.spawns.length).toBeGreaterThan(f0.spawns.length);
    expect(sceneLevel('stacks', 8)).toBe(12);
    expect(sceneLevel('stacks', 1)).toBe(3);
  });

  test('Level formula: floors 1, 4, 6 and 10 are entered with enemy levels 3, 7, 9 and 14', () => {
    for (const [depth, level] of [
      [1, 3],
      [4, 7],
      [6, 9],
      [10, 14],
    ] as const) {
      const sim = makeSim({ scene: 'stacks', depth });
      expect(runState(sim).depth).toBe(depth);
      const levels = new Set([...sim.world.query(Enemy)].map((e) => must(e.get(Enemy)).level));
      expect([...levels]).toEqual([level]);
    }
  });

  test('Enemy stats follow the level: a stand-in of floor 10 (level 14) has 56 health', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 12, { level: 14 });
    expect(hpOf(e)).toBe(56);
    expect(enemyMaxHp('standin', 14, false)).toBe(Math.round(22 * (1 + 0.12 * 13)));
  });

  test('Caps hold: floor 30 has a pack upper bound of 16', () => {
    expect(sectorParams('stacks', 30).packSize).toEqual([6, 16]);
  });

  test('Caps hold: floor 30 has a grid side of 196', () => {
    expect(sectorParams('stacks', 30).size).toBe(196);
  });

  test('Caps hold: floor 30 spawns are at most 600', { timeout: 60_000 }, () => {
    const lv = buildLevel('stacks', levelSeed(7, 'stacks', 30, 0), 30);
    expect(lv.spawns.length).toBeLessThanOrEqual(600);
  });

  test('Plywood appears on floor 4: floor 3 has no plywood floor cells from staging', () => {
    for (const seed of [1, 2, 4, 7]) expect(stagingPlywood(seed, 3)).toBe(0);
  });

  test('Plywood appears on floor 4: floor 4 has few plywood floor cells from staging (sparse, seed dependent)', () => {
    const counts = [1, 2, 4, 7].map((seed) => stagingPlywood(seed, 4));
    for (const n of counts) expect(n).toBeLessThan(100);
    expect(counts.some((n) => n > 0)).toBe(true);
  });

  test('Best depth follows: the player reaches floor 5 and later floor 3, best depth stays 5', () => {
    const sim = makeSim({ scene: 'hub' });
    loadLevel(sim, 'stacks', 5);
    expect(runState(sim).bestDepth).toBe(5);
    loadLevel(sim, 'stacks', 3);
    expect(runState(sim)).toMatchObject({ scene: 'stacks', depth: 3, bestDepth: 5 });
  });
});

describe('Restock level and item level', () => {
  test('New run: every item the vendors stock is level 1', () => {
    const sim = makeSim({ scene: 'hub' });
    const items = stockItems(sim);
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) expect(it.level).toBe(1);
  });

  test('Progress raises the shop: two sectors cleared, best floor 5, hub entered, merchant items level 9', () => {
    expect(restockLevelFor(0, 0)).toBe(1);
    expect(restockLevelFor(2, 0)).toBe(3);
    expect(restockLevelFor(2, 5)).toBe(9);
    expect(restockLevelFor(5, 20)).toBe(29);

    const sim = makeSim({ scene: 'tenement' });
    const r = must(sim.world.get(Run));
    r.sectorsCleared = 2;
    r.bestDepth = 5;
    sim.world.set(Run, r);
    expect(travel(sim, 'hub')).toBe(true);
    expect(restockLevel(sim)).toBe(9);
    const merchant = vendorStock(sim).merchant.map((e) => e.item);
    expect(merchant.length).toBeGreaterThan(0);
    for (const it of merchant) expect(it.level).toBe(9);
  });

  test('Drops follow the enemy: a level 8 enemy drops items of level 8', () => {
    const sim = refSim();
    for (let i = 0; i < 60; i++) {
      const e = spawn(sim, 'standin', 3 + (i % 10) * 1.5, 3 + Math.floor(i / 10) * 2, { level: 8 });
      kill(sim, e);
    }
    const items = [...sim.world.query(Drop)]
      .map((e) => must(e.get(Drop)).item)
      .filter((it): it is Item => it !== null);
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) expect(it.level).toBe(8);
  });

  test('Gamble level: the Vending Machine pulled at restock level 9 gives items of level 9', () => {
    const sim = makeSim({ scene: 'tenement' });
    const r = must(sim.world.get(Run));
    r.sectorsCleared = 2;
    r.bestDepth = 5;
    sim.world.set(Run, r);
    travel(sim, 'hub');
    expect(restockLevel(sim)).toBe(9);
    const vending = must(sim.level.stations.find((s) => s.kind === 'vending'));
    placePlayer(sim, vending.x, vending.z);
    inv(sim).currencies.scrip = 1_000_000;
    const pulled: Item[] = [];
    for (let i = 0; i < 20; i++) {
      step(sim, actions({ commands: [{ type: 'gamble' }] }));
      for (const ev of sim.events) {
        if (ev.type === 'vendor' && ev.station === 'vending' && ev.action === 'gamble' && ev.item) {
          pulled.push(ev.item);
        }
      }
    }
    expect(pulled.length).toBeGreaterThan(0);
    for (const it of pulled) expect(it.level).toBe(9);
  });
});

describe('Run counters and telemetry', () => {
  test('Reference values: a kill, a respawn, a sector exit and a stacks floor each move their counter', () => {
    const arena = refSim();
    kill(arena, spawn(arena, 'standin', 12, 12));
    expect(runState(arena).kills).toBe(1);

    const tenement = makeSim({ scene: 'tenement' });
    die(tenement);
    expect(runState(tenement).deaths).toBe(1);
    step(tenement, actions({ commands: [{ type: 'respawn' }] }));
    expect(runState(tenement).deaths).toBe(1);

    const exit = makeSim({ scene: 'tenement' });
    killGuards(exit);
    useExit(exit);
    expect(runState(exit).sectorsCleared).toBe(1);

    const stacks = makeSim({ scene: 'stacks', depth: 4 });
    expect(runState(stacks).bestDepth).toBe(4);
  });

  test.todo(
    'Reference values: a staged trap fallen for adds one to fell for - trap trigger rules are still open and nothing increments the counter',
  );

  test('Kill count: 10 enemies die and the kill counter reads 10', () => {
    const sim = refSim();
    for (let i = 0; i < 10; i++) kill(sim, spawn(sim, 'standin', 2 + i * 2, 4));
    expect(runState(sim).kills).toBe(10);
  });

  test('Deaths count when the player dies: the counter rises by 1 at the death and stays on respawn', () => {
    const sim = makeSim({ scene: 'tenement' });
    die(sim);
    expect(runState(sim).deaths).toBe(1);
    expect(respawn(sim)).toBe(true);
    expect(runState(sim).deaths).toBe(1);
  });

  test('Exit counts, hub travel does not: sectors cleared rose by 1 only for the sector left through its exit', () => {
    const viaExit = makeSim({ scene: 'tenement' });
    killGuards(viaExit);
    useExit(viaExit);
    expect(runState(viaExit).sectorsCleared).toBe(1);
    expect(travel(viaExit, 'hub')).toBe(true);
    expect(runState(viaExit).sectorsCleared).toBe(1);

    const viaHub = makeSim({ scene: 'tenement' });
    expect(travel(viaHub, 'hub')).toBe(true);
    expect(runState(viaHub).sectorsCleared).toBe(0);
  });

  test.todo(
    'Telemetry in the panel: the Supervisor panel shows the death count - HUD panel, outside src/sim',
  );
});

describe('Death', () => {
  test('Death event: a hit taking health from 8 to 0 emits playerDeath and the flow is dead', () => {
    const sim = makeSim({ scene: 'tenement' });
    const pe = player(sim);
    pe.set(Health, { hp: 8, max: must(pe.get(Health)).max });
    const armor = sim.p.stats.armor ?? 0;
    const raw = (8 * (PLAYER.armorScale + armor)) / PLAYER.armorScale;
    hurtPlayer(sim, raw, 0, 0, 0, null);
    expect(hpOf(pe)).toBe(0);
    expect(sim.events.filter((e) => e.type === 'playerDeath')).toHaveLength(1);
    expect(runState(sim).flow).toBe('dead');
    expect(playerRec(sim).state).toBe('dead');
  });

  test('World calms: while the player is dead no enemy attacks and no damage reaches the player', () => {
    const sim = makeSim({ scene: 'tenement' });
    die(sim);
    const p = playerPos(sim);
    spawn(sim, 'standin', p.x + 1.2, p.z, { awake: true });
    spawn(sim, 'runner', p.x - 1.2, p.z, { awake: true });
    let hits = 0;
    for (let i = 0; i < 240; i++) {
      step(sim, actions());
      hits += sim.events.filter((e) => e.type === 'hit' && e.player).length;
    }
    expect(hits).toBe(0);
    expect(hpOf(player(sim))).toBe(0);
    expect(runState(sim).flow).toBe('dead');
  });

  test('Stim does not resurrect: a stim running at death leaves health at 0', () => {
    const sim = makeSim({ scene: 'tenement' });
    inv(sim).stims = 2;
    const pe = player(sim);
    const max = must(pe.get(Health)).max;
    pe.set(Health, { hp: Math.floor(max / 2), max });
    step(sim, actions({ commands: [{ type: 'useStim' }] }));
    const before = hpOf(pe);
    for (let i = 0; i < 5; i++) step(sim, actions());
    expect(hpOf(pe)).toBeGreaterThan(before);
    die(sim);
    for (let i = 0; i < 80; i++) step(sim, actions());
    expect(hpOf(pe)).toBe(0);
  });

  test.todo(
    'Death screen: the dead screen shows kills, depth reached, best depth and streak - HUD screen, outside src/sim',
  );
});

describe('Respawn', () => {
  test('Reference values: level-gated death penalty: Lv 1-19 loses 0% Scrip, Lv 20-29 loses 10% Scrip rounded down, Lv 30 loses 10% Scrip and 5% XP', () => {
    // Lv 1–19: 0% Scrip loss, 0% XP loss
    for (const [before, after] of [
      [0, 0],
      [4, 4],
      [7, 7],
      [40, 40],
      [100, 100],
      [1234, 1234],
    ] as const) {
      const sim = makeSim({ scene: 'tenement' });
      const r = runState(sim);
      r.level = 19;
      r.xp = 50;
      sim.world.set(Run, r);
      inv(sim).currencies.scrip = before;
      die(sim);
      expect(respawn(sim)).toBe(true);
      expect(inv(sim).currencies.scrip).toBe(after);
      expect(runState(sim).xp).toBe(50);
    }

    // Lv 20–29: 10% Scrip loss rounded down, 0% XP loss
    for (const [before, after] of [
      [0, 0],
      [4, 4],
      [9, 9],
      [10, 9],
      [40, 36],
      [100, 90],
      [1234, 1111],
    ] as const) {
      const sim = makeSim({ scene: 'tenement' });
      const r = runState(sim);
      r.level = 20;
      r.xp = 200;
      sim.world.set(Run, r);
      inv(sim).currencies.scrip = before;
      die(sim);
      expect(respawn(sim)).toBe(true);
      expect(inv(sim).currencies.scrip).toBe(after);
      expect(runState(sim).xp).toBe(200);
    }

    // Lv 30: 10% Scrip loss + 5% XP loss
    const sim30 = makeSim({ scene: 'tenement' });
    const r30 = runState(sim30);
    r30.level = 30;
    r30.xp = 200;
    sim30.world.set(Run, r30);
    inv(sim30).currencies.scrip = 100;
    die(sim30);
    expect(respawn(sim30)).toBe(true);
    expect(inv(sim30).currencies.scrip).toBe(90);
    expect(runState(sim30).xp).toBe(190);
  });

  test('Die and respawn: the scene is hub, health is full and the death count rose by one', () => {
    const sim = makeSim({ scene: 'tenement' });
    die(sim);
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    const h = must(player(sim).get(Health));
    expect(runState(sim)).toMatchObject({ scene: 'hub', flow: 'playing', deaths: 1 });
    expect(h.hp).toBe(h.max);
  });

  test('Scrip penalty: Lv 1 keeps 100 Scrip, Lv 20 keeps 90, Lv 30 keeps 90 Scrip and 95 XP', () => {
    const sim1 = makeSim({ scene: 'tenement' });
    inv(sim1).currencies.scrip = 100;
    die(sim1);
    respawn(sim1);
    expect(inv(sim1).currencies.scrip).toBe(100);

    const sim20 = makeSim({ scene: 'tenement' });
    const r20 = runState(sim20);
    r20.level = 20;
    sim20.world.set(Run, r20);
    inv(sim20).currencies.scrip = 100;
    die(sim20);
    respawn(sim20);
    expect(inv(sim20).currencies.scrip).toBe(90);

    const sim30 = makeSim({ scene: 'tenement' });
    const r30 = runState(sim30);
    r30.level = 30;
    r30.xp = 100;
    sim30.world.set(Run, r30);
    inv(sim30).currencies.scrip = 100;
    die(sim30);
    respawn(sim30);
    expect(inv(sim30).currencies.scrip).toBe(90);
    expect(runState(sim30).xp).toBe(95);
  });

  test('Items are kept: the player respawns with 12 bag items and 6 equipped items and all 18 are still owned', () => {
    const sim = makeSim({ scene: 'tenement' });
    const i = inv(sim);
    for (let k = 0; k < 12; k++) {
      i.items.push(
        generateItem(sim.rng.loot, i, { level: 1, tier: 1, kind: ITEM_SLOTS[k % ITEM_SLOTS.length] }),
      );
    }
    for (const slot of ITEM_SLOTS) {
      i.equipped[slot] = generateItem(sim.rng.loot, i, { level: 1, tier: 1, kind: slot });
    }
    const before = ownedIds(sim);
    expect(before.length).toBeGreaterThanOrEqual(18);
    die(sim);
    respawn(sim);
    expect(ownedIds(sim)).toEqual(before);
  });

  test('Meters are kept: the player respawns at Compliance 30 and Friction 20 and both are unchanged', () => {
    const sim = makeSim({ scene: 'tenement' });
    const r = must(sim.world.get(Run));
    r.compliance = 30;
    r.friction = 20;
    sim.world.set(Run, r);
    die(sim);
    respawn(sim);
    expect(runState(sim)).toMatchObject({ compliance: 30, friction: 20 });
  });

  test('Merchant leans after death: after the first death the merchant stock is biased toward armour calibrated to 1', () => {
    const sim = makeSim({ scene: 'tenement' });
    die(sim);
    respawn(sim);
    expect(runState(sim).deaths).toBe(1);
    const armour = vendorStock(sim)
      .merchant.map((e) => e.item)
      .filter((it) => it.kind !== 'weapon');
    expect(armour.length).toBeGreaterThan(0);
    for (const it of armour) expect(it.calibration).toBe(1);
  });
});

describe('Save data', () => {
  test.todo(
    'Reference values: storage keys collex.save.v1, collex.settings.v1 and collex.story.v1 - the keys are private constants in src/game/storage.ts',
  );

  test('Reference values: the save holds version 2', () => {
    expect(toSave(refSim()).v).toBe(2);
  });

  test('Reference values: the validity rules reject out-of-range saves and accept a valid one', () => {
    const sim = makeSim({ scene: 'tenement' });
    const item = generateItem(sim.rng.loot, inv(sim), { level: 1, tier: 1, kind: 'weapon' });
    inv(sim).items.push(item);
    const fresh = () => structuredClone(toSave(sim));
    expect(parseSave(fresh())).not.toBeNull();

    const stims = fresh();
    stims.inventory.stims = MAX_STIMS + 1;
    expect(parseSave(stims)).toBeNull();

    const friction = fresh();
    friction.run.friction = 101;
    expect(parseSave(friction)).toBeNull();

    const calibration = fresh();
    Object.assign(calibration.inventory.items[0] ?? {}, { calibration: 16 });
    expect(parseSave(calibration)).toBeNull();

    const tier = fresh();
    Object.assign(tier.inventory.items[0] ?? {}, { tier: 7 });
    expect(parseSave(tier)).toBeNull();

    const bag = fresh();
    while (bag.inventory.items.length <= INVENTORY_CAPACITY) bag.inventory.items.push(structuredClone(item));
    expect(parseSave(bag)).toBeNull();
  });

  test('Save round trip: written, parsed by the schema and loaded into a new simulation, inventory and counters are equal', () => {
    const sim = makeSim({ scene: 'tenement' });
    inv(sim).stims = 2; // loading arrives in the hub, which fills up to 2
    const r = must(sim.world.get(Run));
    Object.assign(r, {
      kills: 12,
      deaths: 1,
      sectorsCleared: 2,
      bestDepth: 5,
      compliance: 30,
      friction: 20,
      fellFor: 3,
    });
    sim.world.set(Run, r);
    inv(sim).items.push(generateItem(sim.rng.loot, inv(sim), { level: 1, tier: 1, kind: 'chest' }));

    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(save).not.toBeNull();
    const loaded = createSim({ seed: 7, save: must(save) }) as Sim;
    const counters = (s: Sim) => {
      const x = runState(s);
      return {
        kills: x.kills,
        deaths: x.deaths,
        sectorsCleared: x.sectorsCleared,
        bestDepth: x.bestDepth,
        compliance: x.compliance,
        friction: x.friction,
        fellFor: x.fellFor,
      };
    };
    expect(counters(loaded)).toEqual(counters(sim));
    expect(inv(loaded).items).toEqual(inv(sim).items);
    expect(inv(loaded).equipped).toEqual(inv(sim).equipped);
    expect(inv(loaded).currencies).toEqual(inv(sim).currencies);
    expect(inv(loaded).stims).toBe(inv(sim).stims);
  });

  test('Save round trip: the next item id is equal after a load', () => {
    const sim = makeSim({ scene: 'hub' });
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    const loaded = createSim({ seed: 7, save: must(save) }) as Sim;
    expect(inv(loaded).nextId).toBe(inv(sim).nextId);
  });

  test('Broken save is ignored: a save with friction 140 fails the schema and a fresh run starts', () => {
    const sim = makeSim({ scene: 'tenement' });
    const broken = structuredClone(toSave(sim));
    broken.run.friction = 140;
    expect(parseSave(broken)).toBeNull();
    const fresh = createSim({ seed: 7 }) as Sim;
    expect(runState(fresh)).toMatchObject({ scene: 'hub', friction: 0, sectorsCleared: 0, kills: 0 });
  });

  test('Duplicate ids are rejected: two items sharing an id make the schema reject the save', () => {
    const sim = makeSim({ scene: 'hub' });
    const i = inv(sim);
    i.items.push(generateItem(sim.rng.loot, i, { level: 1, tier: 1, kind: 'weapon' }));
    i.items.push(generateItem(sim.rng.loot, i, { level: 1, tier: 1, kind: 'head' }));
    const save = structuredClone(toSave(sim));
    expect(parseSave(save)).not.toBeNull();
    const second = save.inventory.items[1];
    if (second) second.id = save.inventory.items[0]?.id ?? second.id;
    expect(parseSave(save)).toBeNull();
  });

  test('Load starts in the hub: a save made in the foundry loads into the hub with freshly stocked vendors', () => {
    const made = makeSim({ scene: 'foundry' });
    const save = parseSave(JSON.parse(JSON.stringify(toSave(made))));
    const loaded = createSim({ seed: 7, save: must(save) }) as Sim;
    expect(runState(loaded).scene).toBe('hub');
    expect(vendorStock(loaded).merchant.length).toBeGreaterThan(0);
    expect(vendorStock(loaded).gamblePrice).toBeGreaterThan(0);
  });

  test('Blocked storage: with storage unavailable the game plays without saves and shows no error', async () => {
    await expect(loadRawSave()).resolves.toBeUndefined();
    await expect(storeSave({ v: 2 })).resolves.toBeUndefined();
    expect(runState(makeSim({ scene: 'hub' })).scene).toBe('hub');
  });
});
