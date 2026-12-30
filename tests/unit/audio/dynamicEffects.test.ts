/** Change dynamic-sound-effects: what the shared effects do is a pure function of the game. */
import { describe, expect, test } from 'vitest';
import { PLACE_AIR } from '../../../src/engine/audio/effects/placeAir.data';
import {
  busFor,
  EFFECTS,
  type EffectInput,
  effectLevelFor,
  effectTargets,
  sweepAt,
  watchBoss,
  wetFor,
} from '../../../src/engine/audio/effects/state';
import { ZONE_CHARACTER } from '../../../src/engine/audio/layers';
import { QUALITY } from '../../../src/engine/quality';
import { ZONE_WEATHER } from '../../../src/shared/zoneWeather.data';

const input = (over: Partial<EffectInput> = {}): EffectInput => ({
  character: ZONE_CHARACTER.foundry,
  place: undefined,
  openness: undefined,
  health: 1,
  menu: false,
  halt: false,
  friction: 0,
  calm: false,
  sweep: 0,
  glide: 0,
  release: 0,
  ...over,
});
const at = (over: Partial<EffectInput> = {}) => effectTargets(input(over));

describe('reverb follows the place', () => {
  // Scenario: Passage and hall
  test('a passage is short and close, a hall long and late', () => {
    const passage = at({ openness: 0 });
    const hall = at({ openness: 1 });
    expect(passage.hall).toBeLessThan(hall.hall * 0.6);
    expect(passage.room).toBeGreaterThan(hall.room * 1.5);
    expect(passage.preDelay).toBeLessThan(hall.preDelay * 0.5);
  });

  // Scenario: White Zone and finale
  test('white Zones are almost dry and cold, the finale is wide', () => {
    const plain = at();
    for (const place of ['white_void', 'schematic_vellum', 'hub_bleach']) {
      expect(at({ place }).hall, place).toBeLessThan(plain.hall * 0.45);
      expect(at({ place }).damp, place).toBeGreaterThan(plain.damp);
    }
    expect(at({ place: 'wet_room_finale' }).hall).toBeGreaterThan(plain.hall);
    expect(at({ place: 'wet_room_finale' }).preDelay).toBeGreaterThan(plain.preDelay);
    expect(Object.keys(PLACE_AIR).sort()).toEqual(Object.keys(ZONE_WEATHER).sort());
  });

  // Scenario: Near and far
  test('a distant sound is wetter than a near one', () => {
    expect(wetFor(1)).toBe(1);
    expect(wetFor(0.5)).toBeGreaterThan(1.4);
    expect(wetFor(0.1)).toBeGreaterThan(wetFor(0.5));
  });
});

describe('filter', () => {
  // Scenario: Low health
  test('it closes with falling health, never below the limit, and opens with healing', () => {
    expect(at({ health: 1 }).cutoff).toBe(EFFECTS.open);
    expect(at({ health: EFFECTS.weak }).cutoff).toBe(EFFECTS.open);
    let last = EFFECTS.open + 1;
    for (const health of [0.3, 0.2, 0.1, 0.05, 0]) {
      const { cutoff } = at({ health });
      expect(cutoff).toBeLessThanOrEqual(last);
      expect(cutoff).toBeGreaterThanOrEqual(EFFECTS.weakest);
      last = cutoff;
    }
    expect(at({ health: 0 }).cutoff).toBeCloseTo(EFFECTS.weakest);
  });

  // Scenario: Menu and halt
  test('a menu and a halt muffle the world', () => {
    expect(at({ menu: true }).cutoff).toBe(EFFECTS.menu);
    expect(at({ halt: true }).cutoff).toBe(EFFECTS.halt);
    expect(at({ menu: true, health: 0 }).cutoff).toBeLessThanOrEqual(EFFECTS.menu);
  });

  // Scenario: Last blow
  test('the last blow on a boss opens it, also with low health', () => {
    expect(at({ health: 0, release: 1 }).cutoff).toBe(EFFECTS.open);
    expect(at({ menu: true, release: 1 }).cutoff).toBe(EFFECTS.menu);
    const none = { distance: Infinity, deathTick: -1e9 };
    const near = watchBoss(none, 12, false, 100);
    expect(near.cue).toBe('enter');
    expect(watchBoss(near, 9, false, 130).cue).toBeUndefined();
    expect(watchBoss(near, Infinity, true, 200).cue).toBe('fall');
    // It only lost sight of the player.
    expect(watchBoss(near, Infinity, false, 200).cue).toBeUndefined();
  });
});

describe('phaser and echo', () => {
  // Scenario: Friction
  test('the phaser grows with Friction and stays below the limit', () => {
    expect(at({ friction: 0.2 }).phase).toBe(0);
    expect(at({ friction: 0.6 }).phase).toBeGreaterThan(0.05);
    expect(at({ friction: 1 }).phase).toBeGreaterThan(at({ friction: 0.6 }).phase);
    expect(at({ friction: 1, sweep: 1 }).phase).toBeLessThanOrEqual(EFFECTS.sweepWet);
    expect(at({ friction: 1 }).phaseRate).toBeLessThan(0.5);
  });

  // Scenario: Sweep
  test('a sweep rises and falls without a step and is gone at its end', () => {
    expect(sweepAt(-0.1, 0.8)).toEqual({ depth: 0, glide: 0 });
    expect(sweepAt(0.8, 0.8).depth).toBe(0);
    let last = 0;
    let top = 0;
    for (let age = 0; age <= 0.8; age += 1 / 120) {
      const { depth } = sweepAt(age, 0.8);
      expect(Math.abs(depth - last)).toBeLessThan(0.12);
      last = depth;
      top = Math.max(top, depth);
    }
    expect(top).toBeGreaterThan(0.95);
  });

  // Scenario: Failing signal
  test('only Zones with a failing signal echo every sound a little', () => {
    const echoing = Object.keys(PLACE_AIR).filter((place) => at({ place }).stutter > 0);
    expect(echoing.sort()).toEqual(['astrolabe_abyss', 'hub_collapse', 'splintered_web', 'synaptic_cortex']);
    expect(Math.max(...echoing.map((place) => at({ place }).stutter))).toBeLessThan(0.3);
  });
});

// Scenario: Calm settings
test('with calm settings nothing sweeps, and the broken echo is half as loud', () => {
  const wild = at({ sweep: 1, glide: 0.5, place: 'splintered_web' });
  const calm = at({ sweep: 1, glide: 0.5, place: 'splintered_web', calm: true });
  expect(wild.phase).toBeGreaterThan(0.5);
  expect(calm.phase).toBe(0);
  expect(calm.echo).toBeCloseTo(wild.echo / 2);
  expect(at({ health: 0, calm: true }).cutoff).toBe(at({ health: 0 }).cutoff);
});

// Scenario: Warnings and voices
test('warnings, voices and the interface never pass the effects', () => {
  for (const name of [
    'telegraph_runner',
    'telegraph',
    'vellum_telegraph',
    'bossArrivalKlaxon',
    'entrance_ruby',
    'bark',
    'hit_player',
    'playerDeath',
  ])
    for (const blocked of [false, true])
      for (const level of ['off', 'simple', 'full'] as const)
        expect(busFor(name, true, blocked, level), name).toBe('clean');
  expect(busFor('ui_click', false, false, 'full')).toBe('clean');
  expect(busFor('explosion', true, false, 'full')).toBe('world');
  expect(busFor('explosion', true, true, 'full')).toBe('behind');
  expect(busFor('break_melee', false, false, 'full')).toBe('broken');
  expect(busFor('fault_arc', true, false, 'full')).toBe('broken');
  expect(busFor('fault_arc', true, true, 'full')).toBe('behind');
  // Scenario: Lowest tier
  for (const name of ['explosion', 'break_melee', 'fault_arc'])
    expect(busFor(name, true, true, 'off')).toBe('clean');
});

test('the lowest tier has no effects, the low one no phaser', () => {
  expect(Object.fromEntries(Object.values(QUALITY).map((q) => [q.tier, effectLevelFor(q.tier)]))).toEqual({
    minimal: 'off',
    low: 'simple',
    mid: 'full',
    high: 'full',
    ultra: 'full',
  });
});
