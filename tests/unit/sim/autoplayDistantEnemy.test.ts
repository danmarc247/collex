import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { selectEnemy } from '../../../src/sim/autoplayBot/search';
import { step } from '../../../src/sim/step';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';
import { deployZone } from '../fixtures/campaignRun';
import { makeSim, must, spawn } from './helpers';

test('seed 23 Amber Dew: the bot gets past the bend between two distant packs', () => {
  const save = saveAt(1, { level: 11, cleared: 2, loadout: { tier: 2, weapon: 'rifle' } });
  const sim = makeSim({ scene: 'hub', seed: 23, save });
  deployZone(sim, 'amber_dew');
  const [first, second, ...rest] = sim.world.query(Enemy);
  for (const e of rest) e.destroy();
  must(first).set(Position, { x: 11.0514, z: 10.6008 });
  must(second).set(Position, { x: 13.08, z: 8.0046 });
  must(first).set(Enemy, { awake: false });
  must(second).set(Enemy, { awake: false });
  // Keep both samples on the open bend. The old 20.5 sample now has no body-width exit. The nearest enemy
  // changes as the player rounds the wall, sending it back the other way.
  const player = must(sim.player);
  player.set(Position, { x: 28.36, z: 22.76 });
  const bot = createAutoplayBotState();
  // Replay the crossing in both directions. A single change in nearest target
  // is normal. Reversing along the same two routes repeatedly is not.
  const targets = [];
  for (let tick = 0; tick < 240; tick++) {
    const z = tick % 40 < 20 ? 22.76 : 21.8;
    player.set(Position, { x: 28.36, z });
    stepAutoplayBot(sim, bot);
    targets.push(bot.target?.pursuit?.id);
  }
  expect(targets.filter((_, i) => i % 20 === 0).slice(0, 6)).toEqual([
    first,
    second,
    first,
    second,
    first,
    second,
  ]);
  expect(new Set(targets.slice(-40)).size).toBe(1);
  for (let i = 0; i < 600; i++) {
    step(sim, stepAutoplayBot(sim, bot));
    const pos = must(player.get(Position));
    if (Math.hypot(pos.x - 12, pos.z - 9) < 12) return;
  }
  expect.fail('the player never reached the pack');
});

test('pursuit yields to combat range, an awake threat or a defeated destination', () => {
  const sim = makeSim({ scene: 'hub' });
  const sought = spawn(sim, 'runner', 21, 0);
  const nearer = spawn(sim, 'standin', 19, 0);
  const target = () => selectEnemy(sim, 0, 0, sought)?.entityId;
  expect(target()).toBe(sought);
  nearer.set(Position, { x: 16, z: 0 });
  expect(target()).toBe(nearer);
  nearer.set(Position, { x: 19, z: 0 });
  nearer.set(Enemy, { awake: true });
  expect(target()).toBe(nearer);
  nearer.set(Enemy, { awake: false });
  sought.set(Health, { hp: 0 });
  expect(target()).toBe(nearer);
  sought.destroy();
  expect(target()).toBe(nearer);
});

test('a moving player may cross the same two approach routes repeatedly', () => {
  const sim = makeSim({ scene: 'hub', seed: 23, save: saveAt(1, { level: 11, cleared: 2 }) });
  deployZone(sim, 'amber_dew');
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const left = spawn(sim, 'runner', 10, 10);
  const right = spawn(sim, 'runner', 12, 10);
  const bot = createAutoplayBotState();
  const player = must(sim.player);
  for (let tick = 0; tick < 240; tick++) {
    const onLeft = tick % 40 < 20;
    player.set(Position, { x: onLeft ? 10.9 : 11.1, z: 70 - tick / 10 });
    stepAutoplayBot(sim, bot);
    expect(bot.target?.pursuit?.id).toBe(onLeft ? left : right);
  }
});

test('seed 7 Corroded Noir: pick a route between sleeping packs within engagement distance', () => {
  const save = saveAt(0, { level: 1, loadout: { tier: 1, weapon: 'shotgun' } });
  const sim = makeSim({ scene: 'hub', seed: 7, save });
  deployZone(sim, 'corroded_noir');
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const north = spawn(sim, 'drone', 85, 117.1647);
  const south = spawn(sim, 'heretic', 74.5316, 144.9497);
  north.set(Enemy, { awake: false });
  south.set(Enemy, { awake: false });
  const player = must(sim.player);
  const bot = createAutoplayBotState();
  const targets = new Set<string>();
  for (let tick = 0; tick < 600; tick++) {
    // The recorded approaches reverse along a 2.4 m corridor. Neither
    // target has woken or come into shotgun range.
    player.set(Position, tick % 100 < 50 ? { x: 77.8, z: 130.47 } : { x: 80.22, z: 130.71 });
    stepAutoplayBot(sim, bot);
    if (tick >= 400) targets.add(must(bot.target).label);
  }
  expect(targets.size).toBe(1);
  const other = targets.has(`HOSTILE#${north}`) ? south : north;
  other.set(Enemy, { awake: true });
  player.set(Position, other === north ? { x: 80.22, z: 130.71 } : { x: 77.8, z: 130.47 });
  stepAutoplayBot(sim, bot);
  expect(bot.target?.label).toBe(`HOSTILE#${other}`);
});

test('switching distant targets immediately replaces the old route', () => {
  const sim = makeSim({ scene: 'reference' });
  must(sim.player).set(Position, { x: 5, z: 5 });
  const first = spawn(sim, 'runner', 19, 5);
  const next = spawn(sim, 'runner', 5, 21);
  const bot = createAutoplayBotState();
  const east = stepAutoplayBot(sim, bot);
  expect(bot.target?.label).toContain(`#${first}`);
  expect(east.moveX).toBeGreaterThan(0);
  expect(bot.cachedPath.length).toBeGreaterThan(0);
  first.destroy();
  const south = stepAutoplayBot(sim, bot);
  expect(bot.target?.label).toContain(`#${next}`);
  expect(bot.cachedGoalCell).toBe(bot.target?.cell);
  expect(south.moveZ).toBeGreaterThan(0);
});

test('a fork with tiny reversals commits before the detour can forget the target', () => {
  const sim = makeSim({ scene: 'reference' });
  const player = must(sim.player);
  spawn(sim, 'runner', 20, 5).set(Enemy, { awake: false });
  spawn(sim, 'runner', 5, 20).set(Enemy, { awake: false });
  const bot = createAutoplayBotState();
  const targets = [];
  for (let tick = 0; tick < 95; tick++) {
    player.set(Position, { x: tick % 8 < 4 ? 5.05 : 4.95, z: 5 });
    stepAutoplayBot(sim, bot);
    if (tick > 60) targets.push(bot.target?.pursuit?.id);
  }
  expect(bot.blacklistedCells.size).toBe(0);
  expect(targets[0]).toBeDefined();
  expect(new Set(targets).size).toBe(1);
});

test('a genuine stall against one target still tries a detour', () => {
  const sim = makeSim({ scene: 'reference' });
  must(sim.player).set(Position, { x: 5, z: 5 });
  spawn(sim, 'runner', 20, 5).set(Enemy, { awake: false });
  const bot = createAutoplayBotState();
  for (let tick = 0; tick < 65; tick++) stepAutoplayBot(sim, bot);
  expect(bot.mode).toBe('BACKTRACK');
});
