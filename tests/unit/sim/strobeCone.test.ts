/** Spec floodlight-strobe: the light cone of the third Prop-Tool hit. */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { Tile } from '../../../src/sim/level';
import { WEAPONS } from '../../../src/sim/tuning';
import { cellAt } from '../../../src/sim/world/nav';
import { Enemy, Position } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  invulnerable,
  type Logged,
  must,
  ofType,
  placePlayer,
  refSim,
  run,
  spawn,
  tick,
} from './helpers';

const ATTACK = actions({ attack: true, aimX: 20, aimZ: 12 });
const stateOf = (e: Entity) => must(e.get(Enemy)).state;

/** Player at (12, 12) with a Prop-Tool, aiming along +x. Enemies stand still on their place. */
function arena(weapon: 'proptool' | 'baton' = 'proptool') {
  const sim = refSim();
  equipWeapon(sim, weapon);
  invulnerable(sim);
  placePlayer(sim, 12, 12);
  return sim;
}

type Sim = ReturnType<typeof arena>;

/** Holds the enemies where they are: only the strobe may change their state. */
function hold(places: readonly (readonly [Entity, number, number])[]) {
  return () => {
    for (const [e, x, z] of places) e.set(Position, { x, z });
  };
}

/** Runs until the third swing has struck, and returns the events. */
function combo(sim: Sim, each?: () => void) {
  const log: Logged[] = [];
  while (ofType(log, 'swing').length < 3) log.push(...run(sim, ATTACK, 1, each));
  return log;
}

const strobes = (log: ReturnType<typeof run>) =>
  ofType(log, 'heroEffect').filter((l) => l.ev.effect === 'strobe');

test('the third hit staggers a normal enemy at 4 m without damage, the first two do nothing', () => {
  const sim = arena();
  const e = spawn(sim, 'standin', 16, 12, { awake: true });
  const hp = hpOf(e);
  const keep = hold([[e, 16, 12]]);
  const log: Logged[] = [];
  while (ofType(log, 'swing').length < 2) log.push(...run(sim, ATTACK, 1, keep));
  expect(stateOf(e)).not.toBe('stagger');
  expect(strobes(log)).toHaveLength(0);
  while (ofType(log, 'swing').length < 3) log.push(...run(sim, ATTACK, 1, keep));
  expect(stateOf(e)).toBe('stagger');
  expect(hpOf(e)).toBe(hp);
  expect(strobes(log)).toHaveLength(1);
  const swing = must(ofType(log, 'swing')[2]).ev;
  expect([swing.range, swing.arc]).toEqual([WEAPONS.baton.range[2], WEAPONS.baton.arc[2]]);
});

test('the same enemy does not stagger again within 180 steps', () => {
  const sim = arena();
  const e = spawn(sim, 'standin', 16, 12, { awake: true });
  const keep = hold([[e, 16, 12]]);
  combo(sim, keep);
  const first = tick(sim);
  let again = 0;
  let before = stateOf(e);
  const log: Logged[] = [];
  while (again === 0 && tick(sim) < first + 600) {
    log.push(...run(sim, ATTACK, 1, keep));
    const now = stateOf(e);
    if (now === 'stagger' && before !== 'stagger') again = tick(sim);
    before = now;
  }
  expect(strobes(log).length).toBeGreaterThan(1);
  expect(again - first).toBeGreaterThanOrEqual(180);
});

test('nothing happens behind the player, beyond 5 m, behind a wall or asleep', () => {
  const sim = arena();
  const behind = spawn(sim, 'standin', 8.5, 12, { awake: true, pack: 1 });
  const far = spawn(sim, 'standin', 18.5, 12, { awake: true, pack: 2 });
  const asleep = spawn(sim, 'standin', 16, 11.4, { pack: 3 });
  const hidden = spawn(sim, 'standin', 16, 13.2, { awake: true, pack: 4 });
  const wall = cellAt(sim.nav, 14.2, 12.65);
  sim.level.tiles[wall] = Tile.WALL;
  const keep = hold([
    [behind, 8.5, 12],
    [far, 18.5, 12],
    [asleep, 16, 11.4],
    [hidden, 16, 13.2],
  ]);
  combo(sim, () => {
    keep();
    asleep.set(Enemy, { ...must(asleep.get(Enemy)), awake: false });
  });
  for (const e of [behind, far, asleep, hidden]) expect(stateOf(e)).not.toBe('stagger');
});

test('an elite and a boss get 30 stagger build-up and do not stagger at once', () => {
  for (const [kind, elite] of [
    ['standin', true],
    ['understudy', false],
  ] as const) {
    const sim = arena();
    const e = spawn(sim, kind, 16, 12, { awake: true, elite });
    const before = must(e.get(Enemy)).stagger;
    combo(sim, hold([[e, 16, 12]]));
    expect(stateOf(e), kind).not.toBe('stagger');
    expect(must(e.get(Enemy)).stagger - before, kind).toBeGreaterThan(25);
    expect(must(e.get(Enemy)).stagger - before, kind).toBeLessThanOrEqual(30);
  }
});

test('a baton throws no light cone', () => {
  const sim = arena('baton');
  const e = spawn(sim, 'standin', 16, 12, { awake: true });
  expect(strobes(combo(sim, hold([[e, 16, 12]])))).toHaveLength(0);
  expect(stateOf(e)).not.toBe('stagger');
});
