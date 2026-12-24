import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { isLineClear } from '../../../src/sim/world/nav';
import { Enemy, Position } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';
import { deployZone, descend, killAll } from '../fixtures/campaignRun';
import { hpOf, makeSim, must } from './helpers';

test('seed 11 Polarized Prism floor four: the rifle moves past a clipped wall corner', () => {
  const save = saveAt(2, { level: 17, cleared: 2, loadout: { tier: 3, weapon: 'rifle' } });
  const sim = makeSim({ scene: 'hub', seed: 11, save });
  deployZone(sim, 'polarized_prism');
  for (let i = 0; i < 3; i++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  // Both attempts stalled at this corner. Only 22 cm of the shot crosses the wall.
  const a = { x: 12.446517, z: 58.451094 };
  const b = { x: 10.426159, z: 49.656573 };
  must(sim.player).set(Position, a);
  const [target, ...others] = sim.world.query(Enemy);
  for (const e of others) e.destroy();
  const foe = must(target);
  foe.set(Position, b);
  const bot = createAutoplayBotState();
  const actions = stepAutoplayBot(sim, bot);
  expect(actions.attack).toBe(false);
  expect(Math.hypot(actions.moveX, actions.moveZ)).toBeGreaterThan(0);
  expect(isLineClear(sim.nav, a.x, a.z, b.x, b.z)).toBe(false);
  expect(isLineClear(sim.nav, b.x, b.z, a.x, a.z)).toBe(false);
  const hp = hpOf(foe);
  for (let tick = 0; tick < 240; tick++) {
    step(sim, stepAutoplayBot(sim, bot));
    if (!sim.world.has(foe) || hpOf(foe) < hp) return;
  }
  expect.fail('the player never hit the target after rounding the corner');
});
