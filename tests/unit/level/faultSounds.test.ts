/** Steam, sparks and short circuits are heard where and when they are seen (zoneWeather.test.ts has the picture). */
import { expect, test } from 'vitest';
import { SAMPLES } from '../../../src/engine/audio/samples/manifest';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { steamBreath } from '../../../src/game/view/level/air/steam';
import { viewRng } from '../../../src/game/view/level/rng';
import type { AirSound } from '../../../src/game/view/level/weather/airSound';
import {
  createFaultSounds,
  createShaftSounds,
  FAULT_SOUND,
} from '../../../src/game/view/level/weather/faultSounds';
import { dischargeAt, FAULTS, showerAt, sparkThrows } from '../../../src/game/view/level/weather/faults';

const places = [
  { x: 1, z: 1, yaw: 0, height: 1.5, turn: 0 },
  { x: 6, z: 3, yaw: 1, height: 2, turn: 1 },
  { x: 60, z: 60, yaw: 1, height: 2, turn: 1 },
  { x: 4, z: 9, yaw: 2, height: 1, turn: 2 },
];
const plan = (kind: 'arcs' | 'sparks' | 'steam') => ({
  kind,
  places,
  owns: sparkThrows(places.length, 7).map((s) => s.own),
  vents: places.map((p, i) => ({ x: p.x, z: p.z, phase: i / 4 })),
});
const clocks = (light: number, air: number) => ({ lightTime: { value: light }, airTime: { value: air } });
interface Heard extends AirSound {
  time: number;
}
/** Two minutes at 60 pictures a second. `light` 0 is what calm settings do. */
function listen(kind: 'arcs' | 'sparks' | 'steam', light = 1, seconds = 120): Heard[] {
  const step = createFaultSounds(plan(kind));
  const heard: Heard[] = [];
  const out: AirSound[] = [];
  for (let f = 1; f <= seconds * 60; f++) {
    const time = f / 60;
    out.length = 0;
    step(clocks(time * light, time), { x: 3, z: 3 }, out);
    for (const s of out) heard.push({ ...s, time });
  }
  return heard;
}

// Scenario: Seen and heard together
test('a short circuit is heard in the picture where it appears, at its place', () => {
  const heard = listen('arcs');
  expect(heard.length).toBeGreaterThan(60);
  for (const s of heard) {
    const now = dischargeAt(s.time, 3);
    const before = dischargeAt(s.time - 1.5 / 60, 3);
    expect(places.some((p) => p.x === s.x && p.z === s.z && p.turn === now.turn)).toBe(true);
    expect(before.turn).not.toBe(now.turn);
    expect(s.name).toBe('fault_arc');
  }
});

test('sparks are heard as a shower begins, and steam as a vent begins to swell', () => {
  const { owns } = plan('sparks');
  const sparks = listen('sparks');
  expect(sparks.length).toBeGreaterThan(20);
  for (const s of sparks) {
    const i = places.findIndex((p) => p.x === s.x && p.z === s.z);
    expect(showerAt(s.time, owns[i] ?? 0).age).toBeLessThan(1.5 / 60);
  }
  const steam = listen('steam');
  expect(steam.length).toBeGreaterThan(20);
  for (const s of steam) {
    const i = places.findIndex((p) => p.x === s.x && p.z === s.z);
    const breath = (at: number) => steamBreath(at, i / 4);
    expect(breath(s.time)).toBeLessThan(0.35);
    expect(breath(s.time + 1)).toBeGreaterThan(breath(s.time));
  }
});

// Scenario: Never a crowd
test('far places are silent, and two sounds never start within the limit', () => {
  for (const kind of ['arcs', 'sparks', 'steam'] as const) {
    const heard = listen(kind);
    expect(heard.every((s) => Math.hypot(s.x - 3, s.z - 3) < FAULT_SOUND.reach)).toBe(true);
    for (const [i, s] of heard.entries())
      if (i > 0) expect(s.time - (heard[i - 1]?.time ?? 0)).toBeGreaterThanOrEqual(FAULT_SOUND.gap - 1e-6);
  }
});

// Scenario: Nothing to see, nothing to hear
test('with calm settings the picture shows none, so none is heard; a jump in time is silent', () => {
  expect(listen('arcs', 0)).toEqual([]);
  expect(listen('sparks', 0)).toEqual([]);
  const step = createFaultSounds(plan('arcs'));
  const out: AirSound[] = [];
  step(clocks(5, 5), { x: 3, z: 3 }, out);
  step(clocks(90, 90), { x: 3, z: 3 }, out);
  step(clocks(1, 1), { x: 3, z: 3 }, out);
  expect(out).toEqual([]);
});

test('the sparks fly as before: the shared throws keep the order of the old random numbers', () => {
  const rng = viewRng(7 ^ 0x5bab);
  for (const { own, grains } of sparkThrows(3, 7)) {
    expect(own).toBe(rng());
    for (const g of grains) expect(g).toBe(rng());
    expect(grains).toHaveLength(FAULTS.sparksPerPlace * 4);
  }
});

test('the three sounds have at least six takes, are quiet and carry only a short way', () => {
  for (const name of ['fault_arc', 'fault_sparks', 'fault_steam']) {
    const [sound, sample] = [SOUNDS[name], SAMPLES[name]];
    if (!sound || !sample) throw Error(name);
    expect(sample.variants).toBeGreaterThanOrEqual(6);
    expect(sample.stereo).toBeUndefined();
    expect(sound.gain * sample.gain).toBeLessThan(0.45);
    expect(sound.maxDist).toBeLessThanOrEqual(16);
    expect(sound.maxPerFrame).toBe(1);
  }
});

test('shaft voices follow the nearest visible mouth, stay local and sleep on a frozen clock', () => {
  for (const hot of [true, false]) {
    const step = createShaftSounds(hot, [
      { x: 0, z: 0 },
      { x: 2, z: 0 },
    ]);
    const out: AirSound[] = [];
    for (let i = 0; i < 180; i++) step(clocks(0, i / 10), { x: 12, z: 0 }, out);
    expect(out).toEqual([]);
    for (let i = 180; i < 360; i++) step(clocks(0, i / 10), { x: 3, z: 0 }, out);
    expect(out.length).toBeGreaterThan(1);
    expect(out.length).toBeLessThan(9);
    const name = hot ? 'fault_fire' : 'fault_sump';
    expect(out.every((e) => e.x === 2 && e.name === name)).toBe(true);
    out.length = 0;
    for (let i = 0; i < 50; i++) step(clocks(0, 35.9), { x: 3, z: 0 }, out);
    expect(out).toEqual([]);
    expect(SAMPLES[name]?.scope).toBe(hot ? 'sector-2' : 'sector-5');
    expect(SOUNDS[name]?.maxDist).toBeLessThanOrEqual(8);
  }
});
