import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { generateItem } from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import { MANUAL_GEAR_PICKUP_RADIUS, spawnDrops } from '../../../src/sim/systems/loot';
import { Enemy, Position } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';
import { deployZone } from '../fixtures/campaignRun';
import { inv, makeSim, must, placePlayer, playerPos, refSim } from './helpers';

function gear(sim: ReturnType<typeof refSim>, x: number, z: number) {
  const item = generateItem(sim.rng.loot, inv(sim), { level: 1, kind: 'boots', tier: 2 });
  const drop = must(spawnDrops(sim, x, z, [{ what: 'item', amount: 1, tier: 2, item }])[0]);
  drop.set(Position, { x, z });
  return drop;
}

test('seed 7 Synaptic Cortex does not loop on a drop across the wall', () => {
  const sim = makeSim({
    scene: 'hub',
    seed: 7,
    save: saveAt(4, { level: 25, cleared: 2, loadout: { tier: 3, weapon: 'rifle' } }),
  });
  deployZone(sim, 'synaptic_cortex');
  for (const enemy of sim.world.query(Enemy)) enemy.destroy();
  placePlayer(sim, 158.937747, 83.243253);
  const drop = gear(sim, 159.905349, 88.656059);
  const bot = createAutoplayBotState();
  for (let i = 0; i < 1800; i++) {
    const a = stepAutoplayBot(sim, bot);
    if (a.commands.some((c) => c.type === 'pickup_item')) {
      const p = playerPos(sim);
      expect(Math.hypot(p.x - 159.905349, p.z - 88.656059)).toBeLessThanOrEqual(MANUAL_GEAR_PICKUP_RADIUS);
    }
    step(sim, a);
    if (!sim.world.has(drop)) return;
  }
  expect.fail('the reachable drop was still on the ground after 30 seconds');
});

test('oscillating on one approach yields to other loot and retries when the original drop comes into reach', () => {
  const sim = refSim();
  const first = gear(sim, 16, 12);
  const second = gear(sim, 12, 18);
  const bot = createAutoplayBotState();
  for (let t = 0; t < 720; t++) {
    placePlayer(sim, 12, 12 + Math.sin(t / 10));
    const a = stepAutoplayBot(sim, bot);
    expect(a.commands.some((c) => c.type === 'pickup_item')).toBe(false);
    if (bot.target?.label === `DROP#${second}`) break;
  }
  expect(bot.target?.label).toBe(`DROP#${second}`);
  expect(sim.world.has(first)).toBe(true);
  placePlayer(sim, 15, 12);
  expect(stepAutoplayBot(sim, bot).commands).toContainEqual({ type: 'pickup_item', dropEntityId: first });
});

test('a direct pickup approach does not inherit the previous target’s remaining route', () => {
  const sim = refSim();
  const bot = createAutoplayBotState();
  placePlayer(sim, 5, 5);
  gear(sim, 19, 5);
  stepAutoplayBot(sim, bot);
  expect(bot.cachedPath.length).toBeGreaterThan(0);
  const close = gear(sim, 5, 9);
  stepAutoplayBot(sim, bot);
  expect(bot.target?.label).toBe(`DROP#${close}`);
  expect(bot.cachedPath).toHaveLength(0);
  expect(bot.dropApproaches.get(close)?.shortestPath).toBe(Infinity);
});

test('a stalled drop stays ignored when walking slightly closer on the way to an enemy', () => {
  const sim = refSim();
  const stalledDrop = gear(sim, 16, 12);
  const bot = createAutoplayBotState();
  for (let t = 0; t < 720; t++) {
    placePlayer(sim, 10, 12 + Math.sin(t / 10));
    stepAutoplayBot(sim, bot);
    if (bot.target?.label !== `DROP#${stalledDrop}`) break;
  }
  expect(bot.target?.label).not.toBe(`DROP#${stalledDrop}`);
  // Moving 1 m closer in Euclidean distance (still outside pickup range) must not re-engage the stalled drop.
  placePlayer(sim, 11, 12);
  stepAutoplayBot(sim, bot);
  expect(bot.target?.label).not.toBe(`DROP#${stalledDrop}`);
  // Coming into immediate pickup range still collects it.
  placePlayer(sim, 15, 12);
  expect(stepAutoplayBot(sim, bot).commands).toContainEqual({
    type: 'pickup_item',
    dropEntityId: stalledDrop,
  });
});

test('autoplay loots, fills an empty slot and swaps only for better gear without changing class', () => {
  const sim = refSim(),
    bag = inv(sim),
    bot = createAutoplayBotState();
  const pos = playerPos(sim);
  const first = gear(sim, pos.x, pos.z);
  step(sim, stepAutoplayBot(sim, bot));
  expect(sim.world.has(first)).toBe(false);
  step(sim, stepAutoplayBot(sim, bot));
  const worn = must(bag.equipped.boots);
  const weapon = must(bag.equipped.weapon);
  const boots = generateItem(sim.rng.loot, bag, { kind: 'boots', level: 25, tier: 4 });
  const other = generateItem(sim.rng.loot, bag, {
    kind: 'weapon',
    weaponClass: weapon.weaponClass === 'rifle' ? 'baton' : 'rifle',
    level: 25,
    tier: 4,
  });
  bag.items.push(other, boots);
  step(sim, stepAutoplayBot(sim, bot));
  expect(bag.equipped.boots?.id).toBe(boots.id);
  expect(bag.items).toContain(worn);
  expect(bag.equipped.weapon?.id).toBe(weapon.id);
  expect(stepAutoplayBot(sim, bot).commands.some((c) => c.type === 'equip')).toBe(false);
});

test('campaign dashes on a clear approach, then stops to pick up the item', () => {
  const sim = refSim(),
    bot = createAutoplayBotState();
  bot.campaign = true;
  placePlayer(sim, 5, 12);
  const drop = gear(sim, 18, 12);
  const start = stepAutoplayBot(sim, bot);
  expect(start.dodge).toBe(true);
  step(sim, start);
  for (let i = 0; i < 180 && sim.world.has(drop); i++) step(sim, stepAutoplayBot(sim, bot));
  expect(sim.world.has(drop)).toBe(false);
});
