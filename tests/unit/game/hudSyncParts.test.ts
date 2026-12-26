import { describe, expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { INSPECTION_PAD_SPOT } from '../../../src/game/contracts/inspectionPad';
import { TELEMETRY_WALL_SPOT } from '../../../src/game/contracts/telemetryWall';
import { HUB_SHORTCUTS } from '../../../src/game/game/hubShortcuts.data';
import type { EnemyScan } from '../../../src/game/hudSync/enemies';
import {
  barLevel,
  barName,
  energyPercent,
  hasEnergyBar,
  type LiveState,
} from '../../../src/game/hudSync/enemyBars';
import { createFloats } from '../../../src/game/hudSync/floats';
import { createMinimapFeed } from '../../../src/game/hudSync/minimap';
import { stationPrompt } from '../../../src/game/hudSync/place';
import type { Project } from '../../../src/game/hudSync/project';
import { createProvingFeed } from '../../../src/game/hudSync/proving';
import { HUD_SYNC } from '../../../src/game/hudSync/tuning.data';
import { createProvingBay, damageProvingTarget, stepProvingBay } from '../../../src/sim/systems/provingBay';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import type { SimEvent } from '../../../src/sim/world/events';
import type { Sim } from '../../../src/sim/world/sim';

const rig = {} as CameraRig;
const vp = { w: 100, h: 100 };
const project: Project = (_rig, x, y, z) => ({ x: x + z, y, ok: true });
const hero = { x: 4, z: 1 };
const scanOf = (spots: { x: number; z: number }[], bossId = -1) =>
  ({
    alive: spots.length,
    stragglers: spots.slice(0, 5).map((s, id) => ({ id, ...s })),
    stragglerCount: Math.min(5, spots.length),
    boss: { id: bossId },
  }) as unknown as EnemyScan;

describe('floating text', () => {
  const events = (...e: unknown[]) => e as SimEvent[];
  const shown = (f: ReturnType<typeof createFloats>) => {
    f.advance(rig, vp, 0.1);
    return f.shown.map(({ text, style, x }) => ({ text, style, x }));
  };

  // Scenario: Small delta
  test('gains and losses of the run float over the hero with sign and reason, small ones not at all', () => {
    const f = createFloats(project);
    f.read(
      events(
        { type: 'compliance', delta: 3, reason: 'ON TIME' },
        { type: 'friction', delta: -2.4, reason: 'QUIET' },
        { type: 'friction', delta: 0.9, reason: 'NOISE' },
        { type: 'friction', delta: 0.4, reason: 'HUM' },
      ),
      hero,
    );
    expect(shown(f)).toEqual([
      { text: '+3 Rating: ON TIME', style: 'compliance', x: 5 },
      { text: '-2 Entropy: QUIET', style: 'friction', x: 5 },
    ]);
  });

  test('the oldest text goes first when there are too many, and all go with the level', () => {
    const f = createFloats(project);
    const pickups = Array.from({ length: HUD_SYNC.maxFloats + 2 }, (_, i) => ({
      type: 'pickup',
      what: 'tape',
      x: 0,
      z: 0,
      amount: i + 1,
    }));
    f.read(events(...pickups), hero);
    const texts = shown(f).map((x) => x.text);
    expect(texts).toHaveLength(HUD_SYNC.maxFloats);
    expect(texts[0]).toBe('+3 Alloy & Bolts');
    f.read(events({ type: 'level' }), hero);
    expect(shown(f)).toEqual([]);
  });

  test('a pile totals scrip and stims separately without duplicating critical hits', () => {
    const f = createFloats(project);
    const pickup = (what: string, amount: number) => ({ type: 'pickup', x: 4, z: 1, what, amount });
    f.read(
      events(pickup('scrip', 4), pickup('stim', 1), { type: 'hit', x: 4, z: 1, amount: 32, crit: true }),
      hero,
    );
    f.advance(rig, { w: 640, h: 360 }, 0.1);
    f.read(events(pickup('scrip', 3), pickup('stim', 2)), hero);
    f.advance(rig, { w: 640, h: 360 }, 0.1);
    expect(f.shown.map((f) => f.text)).toEqual(['+7 Scrip', '+3 Stim']);
    expect(Math.abs((f.shown[0]?.y ?? 0) - (f.shown[1]?.y ?? 0))).toBeGreaterThanOrEqual(24);
    f.advance(rig, vp, HUD_SYNC.floatLifetime);
    expect(f.shown).toHaveLength(0);
  });

  test('every pickup and every reason of the simulation reads as words, not as an id', () => {
    const f = createFloats(project);
    f.read(
      events(
        { type: 'pickup', what: 'redaction', x: 0, z: 0, amount: 1 },
        { type: 'compliance', delta: 2, reason: 'streak' },
        { type: 'compliance', delta: 1, reason: 'kill' },
        { type: 'compliance', delta: -1, reason: 'decay' },
        { type: 'friction', delta: 6, reason: 'stillness' },
        { type: 'friction', delta: 8, reason: 'camera' },
        { type: 'friction', delta: 15, reason: 'unscripted_exit' },
        { type: 'friction', delta: 10, reason: 'rigged offer' },
      ),
      hero,
    );
    expect(shown(f).map((x) => x.text)).toEqual([
      '+1 Cipher Key',
      '+2 Rating: kill streak',
      '+1 Rating: kill',
      '-1 Rating: no kills',
      '+6 Entropy: standing still',
      '+8 Entropy: camera',
      '+15 Entropy: left without a kill',
      '+10 Entropy: rigged offer',
    ]);
  });

  test('a text ends after its time', () => {
    const f = createFloats(project);
    f.read(events({ type: 'pickup', x: 0, z: 0, what: 'scrip', amount: 5 }), hero);
    f.advance(rig, vp, HUD_SYNC.floatLifetime - 0.01);
    expect(f.shown).toHaveLength(1);
    f.advance(rig, vp, 0.02);
    expect(f.shown).toHaveLength(0);
  });
});

describe('enemy bars', () => {
  const E = { kind: 'standin', elite: false, level: 0, attackCooldown: 0 } as const;
  const live = (over: object) => ({ affixes: [], ...over }) as unknown as LiveState;

  test('the level is that of the enemy, else that of the run, and at least 1', () => {
    expect(barLevel(E, live({ spawnLevel: 7.9 }), 3)).toBe(7);
    expect(barLevel({ ...E, level: 5 }, undefined, 3)).toBe(5);
    expect(barLevel(E, undefined, 3)).toBe(3);
    expect(barLevel(E, live({ spawnLevel: 0 }), 0)).toBe(1);
  });

  test('casters and shielded enemies have a second bar, which fills with the cooldown', () => {
    expect(hasEnergyBar(E, undefined)).toBe(false);
    expect(hasEnergyBar({ ...E, kind: 'drone' }, undefined)).toBe(true);
    expect(hasEnergyBar(E, live({ affixes: ['arc_capacitor'] }))).toBe(true);
    expect(energyPercent(E)).toBe(100);
    expect(energyPercent({ ...E, attackCooldown: ENEMY_STATS.standin.cooldown * 2 })).toBe(0);
  });

  test('names: the model when there is one, with ELITE in front', () => {
    expect(barName(E, undefined)).toBe('PROXY FRAME');
    const model = live({ archetypeId: 'paper_guard' });
    expect(barName({ ...E, elite: true }, model)).toBe('ELITE PAPER GUARD');
  });
});

describe('minimap', () => {
  test('Idle enemy in view', () => {
    const map = createMinimapFeed();
    map.begin(minimapSim(), [], 0);
    map.enemy(1, { awake: false, elite: false, pack: 1 }, { x: 5, z: 0 }, false, 25);
    expect(map.dots).toEqual([{ x: 5, z: 0, kind: 'enemy' }]);
  });
  test('Minimap range includes the 26 m boundary but excludes an enemy at 30 m', () => {
    const map = createMinimapFeed();
    map.begin(minimapSim(), [], 0);
    const enemy = { awake: true, elite: false, pack: 1 };
    for (const x of [26, 30]) map.enemy(x, enemy, { x, z: 0 }, false, x * x);
    expect(map.dots).toEqual([{ x: 26, z: 0, kind: 'enemy' }]);
  });

  function minimapSim() {
    const level = { w: 1, h: 1, tiles: [], rooms: [], stations: [] };
    return {
      level,
      nav: { w: 1, h: 1, walk: new Uint8Array(1) },
      world: { get: () => undefined, query: () => [] },
    } as unknown as Sim;
  }

  test('dots are read again after the interval, not in every frame', () => {
    const map = createMinimapFeed();
    const sim = minimapSim();
    const frame = (dt: number, at: { x: number; z: number }) => {
      const isNew = map.begin(sim, [], dt);
      map.enemy(1, { awake: true, elite: false, pack: 1 }, at, false, 0);
      map.finish(sim, false, hero, scanOf([]));
      return isNew;
    };
    expect(frame(0, { x: 1, z: 1 })).toBe(true);
    expect(map.dots).toEqual([{ x: 1, z: 1, kind: 'enemy' }]);
    expect(frame(HUD_SYNC.minimapScanInterval / 2, { x: 2, z: 1 })).toBe(false);
    expect(map.dots[0]?.x).toBe(1);
    frame(HUD_SYNC.minimapScanInterval, { x: 3, z: 1 });
    expect(map.dots).toEqual([{ x: 3, z: 1, kind: 'enemy' }]);
    expect(map.feed.packs).toEqual([{ id: 1, x: 3, z: 1, n: 1 }]);
  });

  test('the last five hostiles are marked where they are now; six, a boss or an outpost mark none', () => {
    const map = createMinimapFeed();
    const simOf = (theme: string) =>
      ({
        level: { theme, w: 1, h: 1, tiles: [], rooms: [], stations: [] },
        nav: { w: 1, h: 1, walk: new Uint8Array(1) },
        world: { get: () => undefined, query: () => [] },
      }) as unknown as Sim;
    const zone = simOf('tenement');
    const marked = (sim: Sim, scan: EnemyScan) => {
      map.begin(sim, [], 0);
      map.finish(sim, false, hero, scan);
      return map.feed.stragglers;
    };
    const at = (n: number) => Array.from({ length: n }, (_, i) => ({ x: 40 + i, z: 9 }));
    expect(marked(zone, scanOf(at(6)))).toEqual([]);
    expect(marked(zone, scanOf(at(5)))).toEqual(at(5));
    expect(marked(zone, scanOf([{ x: 41, z: 9 }]))).toEqual([{ x: 41, z: 9 }]);
    // Same number of hostiles, one of them walked on.
    expect(marked(zone, scanOf([{ x: 43, z: 9 }]))).toEqual([{ x: 43, z: 9 }]);
    expect(marked(zone, scanOf(at(1), 7))).toEqual([]);
    expect(marked(simOf('hub'), scanOf(at(2)))).toEqual([]);
  });
});

describe('station prompt', () => {
  const at = (nearStation: string, exitOpen = false, depth = 0, pos = { x: 0, z: 0 }) =>
    stationPrompt({ nearStation, exitOpen, depth, scene: 'hub' } as Parameters<typeof stationPrompt>[0], pos);

  test('nothing in reach, a sealed exit, an open one, and the other names in Outpost II', () => {
    expect(at('')).toBeNull();
    expect(at('exit')?.text).toBe('Exit sealed. The sector is not finished.');
    expect(at('exit', true)?.text).toBe('F  Leave the sector');
    expect(at('merchant')?.text).not.toBe(at('merchant', false, 1)?.text);
  });

  test('the inspection pad of Outpost I comes before the station next to it', () => {
    expect(at('gaffer', false, 0, INSPECTION_PAD_SPOT)?.text).toBe('F  Inspect the rig');
    expect(at('gaffer', false, 1, INSPECTION_PAD_SPOT)?.text).not.toContain('rig');
  });

  test('the telemetry wall names its shortcut, and a station in reach comes first', () => {
    const key = HUB_SHORTCUTS.find((s) => s.target === 'telemetry')?.code;
    expect(key).toBeDefined();
    expect(at('', false, 0, TELEMETRY_WALL_SPOT)).toMatchObject({
      text: 'F  Read the telemetry wall',
      shortcut: key,
    });
    expect(at('', false, 1, TELEMETRY_WALL_SPOT)).toBeNull();
    expect(at('supervisor', false, 0, TELEMETRY_WALL_SPOT)?.text).toContain('Talk to');
  });
});

describe('proving bay readout', () => {
  test('each hit leaves the DPS window exactly five seconds after it lands', () => {
    const bay = createProvingBay({ seed: 7, initialMode: 'single_standin' });
    const sim = { provingBay: bay };
    const player = bay.center;
    const feed = createProvingFeed();
    const frames = (n: number) => {
      let shown = feed.read(sim, player, true);
      for (let i = 0; i < n; i++) {
        stepProvingBay(bay, { player });
        shown = feed.read(sim, player, true);
      }
      return shown;
    };
    const hit = (amount: number) =>
      damageProvingTarget(bay, bay.targets[0]?.id ?? '', { amount, crit: false });
    const idle = frames(0);
    expect(frames(5)).toBe(idle);
    hit(100);
    frames(60);
    hit(20);
    const both = frames(1);
    expect(both?.rollingDps).toBe(24);
    expect(frames(238)).toBe(both);
    expect(frames(1)?.rollingDps).toBe(4);
    expect(frames(59)?.rollingDps).toBe(4);
    const expired = frames(1);
    expect(expired).toMatchObject({ rollingDps: 0, windowDamage: 0, totalHits: 2, totalDamage: 120 });
    expect(frames(1)).toBe(expired);
    expect(feed.read(sim, player, false)).toBeNull();
  });

  test('an ailment-only hit updates the readout without advancing the tick or hit count', () => {
    const bay = createProvingBay({ seed: 7 });
    const feed = createProvingFeed();
    const read = () => feed.read({ provingBay: bay }, bay.center, true);
    expect(read()?.ailmentBuildup.burn).toBe(0);
    damageProvingTarget(bay, bay.targets[0]?.id ?? '', { amount: 0, ailments: { burn: 30 } });
    expect(read()).toMatchObject({ totalHits: 0, ailmentBuildup: { burn: 30 } });
  });

  test('the idle target reset clears buildup even while its damage still counts', () => {
    const bay = createProvingBay({ seed: 7, initialMode: 'single_standin' });
    const feed = createProvingFeed();
    const read = () => feed.read({ provingBay: bay }, bay.center, true);
    damageProvingTarget(bay, bay.targets[0]?.id ?? '', { amount: 10, crit: false, ailments: { burn: 30 } });
    expect(read()?.ailmentBuildup.burn).toBeGreaterThan(0);
    for (let i = 0; i < 180; i++) stepProvingBay(bay);
    expect(read()).toMatchObject({ rollingDps: 2, ailmentBuildup: { burn: 0 } });
    expect(feed.read({}, bay.center, true)).toBeNull();
  });
});
