/** The bot gets to an enemy that keeps its distance, instead of rolling away from every shot. */
import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { Health, Position, Projectile } from '../../../src/sim/world/traits';
import { ScriptedPlayer } from '../playthrough/campaign/scriptedPlayer';
import { equipWeapon, must, refSim, spawn } from './helpers';

test('seed 11 Corroded Noir: after eight seconds out of reach the bot rolls at the enemy, not away', () => {
  const sim = refSim();
  const { x, z } = must(must(sim.player).get(Position));
  equipWeapon(sim, 'shotgun');
  const foe = spawn(sim, 'heretic', x, z - 6, { awake: true });
  const bot = createAutoplayBotState();
  const decide = () => {
    // The enemy walks back as fast as the player follows, and its canister is about to land.
    must(sim.player).set(Position, { x, z });
    foe.set(Position, { x, z: z - 6 });
    bot.stallTicks = 0;
    return stepAutoplayBot(sim, bot);
  };
  const canister = sim.world.spawn(
    Position({ x, z: z - 1.5 }),
    Projectile({ kind: 'canister', fromPlayer: false }),
  );
  const early = decide();
  expect(early.dodge).toBe(true);
  expect(early.moveZ).toBeGreaterThan(0);
  for (let tick = 0; tick < 8 * 60; tick++) decide();
  const late = decide();
  expect(late.dodge).toBe(true);
  expect(late.moveZ).toBeLessThan(0);
  // Between two canisters it fires over the whole range of the weapon.
  canister.destroy();
  expect(decide().attack).toBe(true);
});

test('seed 11 Polarized Prism: with no way out of a mark the player fights the enemy next to it', () => {
  const sim = refSim();
  const { x, z } = must(must(sim.player).get(Position));
  const foe = spawn(sim, 'standin', x, z - 1, { awake: true });
  const player = new ScriptedPlayer(sim, 'baton');
  let attacks = 0;
  for (let tick = 0; tick < 300; tick++) {
    // Every way is blocked: the place stays the same while a new mark follows on every old one.
    must(sim.player).set(Position, { x, z });
    foe.set(Position, { x, z: z - 1 });
    foe.set(Health, { hp: 1000 });
    if (tick % 10 === 0) player.watch({ x, z, range: 2, arc: Math.PI * 2, angle: 0, steps: 60 });
    player.play((a) => {
      // The first marks leave time for a swing, the later ones overlap.
      if (a.attack && tick >= 60) attacks++;
    });
  }
  expect(attacks).toBeGreaterThan(3);
});
