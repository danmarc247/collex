import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Tile } from '../../../src/sim/level';
import { summarize } from '../../../src/sim/summary';
import { loadLevel } from '../../../src/sim/systems/flowState';
import type { SimEvent } from '../../../src/sim/world/events';
import { createFieldEncountersSim, stepFieldEncounters } from '../../../src/sim/world/fieldEncounters';
import { cellAt } from '../../../src/sim/world/nav';
import { awarenessState, createSense, hearEvent, seeStep, visible } from '../../../src/sim/world/perception';
import { Npc } from '../../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, refSim, run } from './helpers';

const observer = { x: 12, z: 12, yaw: 0 };
test.each([
  [0, 5, true],
  [0, -5, false],
  [0, -1.2, true],
  [0, 9, true],
  [0, 9.01, false],
] as const)('sight at offset %s,%s', (x, z, result) => {
  expect(visible(observer, 12 + x, 12 + z)).toBe(result);
});
test('both cone edges at 54 and 56 degrees', () => {
  for (const a of [-56, -54, 54, 56]) {
    const angle = (a * Math.PI) / 180;
    expect(visible(observer, 12 + 5 * Math.sin(angle), 12 + 5 * Math.cos(angle))).toBe(Math.abs(a) === 54);
  }
});
test('a wall hex occludes the cone', () => {
  const sim = refSim();
  const cell = cellAt(sim.nav, 12, 14);
  sim.level.tiles[cell] = Tile.FLOOR;
  expect(visible(observer, 12, 16, sim)).toBe(true);
  sim.level.tiles[cell] = Tile.WALL;
  expect(visible(observer, 12, 16, sim)).toBe(false);
});
test.each([
  [2, 20, 1],
  [3, 20, 1],
  [5, 45, 1],
  [6, 45, 1],
  [8, 45, 0.5],
] as const)('awareness at %s m after %s steps', (distance, steps, expected) => {
  const sense = createSense();
  for (let i = 0; i < steps; i++) seeStep(sense, observer, 12, 12 + distance);
  expect(sense.awareness).toBe(expected);
});
test('decay reaches half after 60 and zero after 120', () => {
  const s = createSense();
  for (let i = 0; i < 30; i++) seeStep(s, observer, 12, 14);
  expect(s.awareness).toBe(1);
  for (let i = 1; i <= 121; i++) {
    seeStep(s, observer, 12, 7);
    if (i === 60) expect(s.awareness).toBe(0.5);
    if (i >= 120) expect(s.awareness).toBe(0);
  }
});
test('no flicker at either awareness boundary', () => {
  let band = awarenessState(0.35, 'unaware');
  expect(band).toBe('curious');
  for (const a of [0.71, 0.66, 0.72, 0.55]) {
    band = awarenessState(a, band);
    expect(band).toBe('alert');
  }
  expect(awarenessState(0.549, band)).toBe('curious');
  expect(awarenessState(0.2, 'curious')).toBe('curious');
  expect(awarenessState(0.199, 'curious')).toBe('unaware');
});
function noise(type: 'shot' | 'explosion', d: number): SimEvent {
  const point = { x: 12 + d, z: 12 };
  return type === 'shot'
    ? { type, ...point, entity: 1, weapon: 'rifle', angle: 0 }
    : { type, ...point, radius: 1 };
}
test.each([
  ['shot', 18, 11],
  ['explosion', 35, 20],
] as const)('%s hearing with and without a wall', (type, d, half) => {
  const sim = refSim();
  const level = { ...sim.level, w: 100, h: 100, tiles: new Array<number>(10000).fill(Tile.FLOOR) };
  const area = { level, nav: { ...sim.nav, w: 100, h: 100 } };
  const s = createSense();
  level.tiles[cellAt(area.nav, 16, 12)] = Tile.WALL;
  expect(hearEvent(s, observer, noise(type, d), false, area)).toBe(false);
  expect(s.awareness).toBe(0);
  expect(hearEvent(s, observer, noise(type, half), false, area)).toBe(true);
  level.tiles.fill(Tile.FLOOR);
  const heard = createSense();
  expect(hearEvent(heard, observer, noise(type, d), false, area)).toBe(true);
  expect(heard.awareness).toBe(0.5);
  expect(heard.heardX).toBe(12 + d);
  expect(heard.targetYaw).toBeCloseTo(Math.PI / 2);
});
test.each([
  ['dodge', 6],
  ['hit', 10],
  ['propBreak', 14],
  ['shot', 22],
  ['static', 30],
  ['explosion', 40],
] as const)('%s at radius %s and just beyond', (type, d) => {
  const s = createSense();
  const sound = (r: number) => ({ type, x: 12 + r, z: 12, player: true }) as SimEvent;
  expect(hearEvent(s, observer, sound(d + 0.01), false)).toBe(false);
  expect(hearEvent(s, observer, sound(d), false)).toBe(true);
});
test.each([true, false])('startle duration never stacks for bystander=%s', (crew) => {
  const s = createSense();
  const duration = crew ? 120 : 60;
  hearEvent(s, observer, noise('explosion', 8), crew);
  for (let i = 0; i < duration; i++) {
    if (i === 30) hearEvent(s, observer, noise('explosion', 8), crew);
    expect(s.startle).toBe(duration - i);
    seeStep(s, observer, 12, 0);
  }
  expect(s.startle).toBe(0);
});
test('a far explosion raises awareness without cowering', () => {
  const s = createSense();
  hearEvent(s, observer, noise('explosion', 20), true);
  expect(s).toMatchObject({ awareness: 0.5, startle: 0 });
});
test('mechanic only counts visible patience and a distant shot resets it', () => {
  const sim = createFieldEncountersSim(7, {
    mechanics: [{ id: 'one', x: 12, z: 12, defaultYaw: 0 }],
    intercoms: [],
  });
  const m = must(sim.mechanics[0]);
  const tick = (z: number, events: SimEvent[] = []) =>
    stepFieldEncounters(sim, { playerX: 12, playerZ: z, events });
  for (let i = 0; i < 200; i++) tick(8.8);
  expect(m.state).toBe('guarded');
  expect(m.patienceSteps).toBe(0);
  for (let i = 0; i < 99; i++) tick(15.2);
  expect(m.patienceSteps).toBe(99);
  tick(15.2, [noise('shot', 15)]);
  expect(m.patienceSteps).toBe(0);
  for (let i = 0; i < 179; i++) tick(15.2);
  expect(m.state).not.toBe('trusted_trade');
  tick(15.2);
  expect(m.state).toBe('trusted_trade');
});
test('perception code has no clock, random or renderer dependency', () => {
  for (const file of ['world/perception', 'npc/routines', 'npc/hubNpcs', 'world/fieldEncounters']) {
    const source = readFileSync(`src/sim/${file}.ts`, 'utf8');
    expect(source).not.toMatch(/Math\.random|Date\.now|performance\.now|from ['"]three|document\.|window\./);
  }
});

test('seed 7 operators, call boxes and clean hub reload', () => {
  const sim = makeSim({ scene: 'hub' });
  const start = summarize(sim).npcs;
  expect(sim.world.query(Npc).filter((e) => must(e.get(Npc)).callsign).length).toBe(3);
  expect(start?.filter((n) => n.callsign)).toEqual([
    expect.objectContaining({ id: 'quartermaster', x: 16.5, z: 14, state: 'idle_console' }),
    expect.objectContaining({ id: 'optics_tech', x: 29, z: 27, state: 'idle_console' }),
    expect.objectContaining({ id: 'telemetry_archivist', x: 9, z: 15.5, state: 'idle_console' }),
  ]);
  run(sim, actions(), 12);
  expect(sim.npcs?.hub?.tick).toBe(12);
  loadLevel(sim, 'tenement', 0);
  expect(summarize(sim).npcs).toContainEqual(
    expect.objectContaining({ id: 'intercom_corroded_01', state: 'idle' }),
  );
  run(sim, actions(), 12);
  expect(sim.fieldEncounters?.tick).toBe(12);
  loadLevel(sim, 'hub', 0);
  expect(sim.npcs?.hub?.tick).toBe(0);
  expect(summarize(sim).npcs).toEqual(start);
});
test('curious turns 90 degrees, alert greets, then returns home', () => {
  const sim = makeSim({ scene: 'hub' });
  const op = () => must(summarize(sim).npcs?.find((n) => n.id === 'quartermaster'));
  placePlayer(sim, 16.5, 15.2);
  run(sim, actions(), 7);
  expect(op().awareness).toBe(0.35);
  expect(op().yaw).toBeLessThan(Math.PI / 2);
  run(sim, actions(), 7);
  expect(op().state).toBe('greet_ready');
  run(sim, actions(), 46);
  expect(Math.abs(op().yaw)).toBeLessThan(Math.PI / 18);
  placePlayer(sim, sim.level.start.x, sim.level.start.z);
  run(sim, actions(), 240);
  expect(op().state).toBe('idle_console');
  expect(op().yaw).toBeCloseTo(Math.PI / 2, 2);
});

test('a live shot cancels barking and turns the operator for one brace interval', () => {
  const sim = makeSim({ scene: 'hub' });
  const runtime = must(sim.npcs);
  const op = must(runtime.hub?.operators[0]);
  op.barkTimer = 1;
  op.state = 'barking';
  runtime.sounds.push({ type: 'shot', entity: 1, weapon: 'rifle', angle: 0, x: op.x, z: op.z + 3 });
  run(sim, actions(), 1);
  expect(op.barkTimer).toBe(0);
  expect(op.state).not.toBe('barking');
  expect(op.facingYaw).toBeLessThan(Math.PI / 2);
  expect(summarize(sim).npcs?.[0]).toMatchObject({ braced: true, awareness: 0.5 });
  run(sim, actions(), 59);
  expect(op.sense?.startle).toBe(1);
  run(sim, actions(), 1);
  expect(summarize(sim).npcs?.[0]?.braced).toBe(false);
});
