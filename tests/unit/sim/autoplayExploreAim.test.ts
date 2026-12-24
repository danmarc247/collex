/** While exploring, the bot aims at the cell it heads for, not at the next waypoint (Collex-3c8i). */
import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { Enemy } from '../../../src/sim/world/traits';
import { must } from './helpers';

test('the bot aims at its goal while it explores', () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  try {
    for (const e of [...sim.world.query(Enemy)]) e.destroy();
    const bot = createAutoplayBotState();
    let onPath = 0;
    for (let i = 0; i < 600; i++) {
      // Any blocked cell makes the bot follow a path instead of walking straight; this one is not on its way.
      bot.blacklistedCells.add(0);
      const actions = stepAutoplayBot(sim, bot);
      if (bot.mode === 'EXPLORE' && bot.target?.label.startsWith('FRONTIER')) {
        if (bot.cachedPath.length > 1) onPath++;
        const goal = must(bot.target);
        expect([actions.aimX, actions.aimZ]).toEqual([goal.x, goal.z]);
      }
      step(sim, actions);
    }
    expect(onPath).toBeGreaterThan(20);
  } finally {
    destroySim(sim);
  }
});
