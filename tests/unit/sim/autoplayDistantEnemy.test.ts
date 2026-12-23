import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/ai/autoplayBot';
import { selectEnemy } from '../../../src/sim/ai/autoplayBot/search';
import { step } from '../../../src/sim/step';
import { Enemy, Health, Position } from '../../../src/sim/traits';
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
  must(second).set(Position, { x: 13.0062, z: 8.0046 });
  must(first).set(Enemy, { awake: false });
  must(second).set(Enemy, { awake: false });
  // Positions from the first floor after the Hydra fell. The nearest enemy
  // changes as the player rounds the wall, sending it back the other way.
  const player = must(sim.player);
  player.set(Position, { x: 28.36, z: 22.76 });
  const bot = createAutoplayBotState();
  // Replay the crossing in both directions. A single change in nearest target
  // is normal. Reversing along the same two routes repeatedly is not.
  const targets = [];
  for (const z of [22.76, 20.5, 22.76, 20.5, 22.76, 20.5, 22.76, 20.5]) {
    player.set(Position, { x: 28.36, z });
    stepAutoplayBot(sim, bot);
    targets.push(bot.target?.pursuit?.id);
  }
  expect(targets.slice(0, 2)).toEqual([first, second]);
  expect(new Set(targets.slice(-3)).size).toBe(1);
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
