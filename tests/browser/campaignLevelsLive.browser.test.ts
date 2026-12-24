/**
 * Enemy levels before and after the finale in the running game, deployed from the gate (Collex-4rc3).
 * First pass: the fixed level of the Zone. Campaign cleared: the level of the player.
 */
import { expect, test } from 'vitest';
import { enemyFightLevel } from '../../src/sim/systems/combat/enemyState';
import { Enemy } from '../../src/sim/world/traits';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { storyWithEnding, withSavedGame } from './fixtures/savedGame';

/** Ordinary enemies roll two levels around the Zone's. */
const SPREAD = 2;
/** The guard of a floor stands this far above it. */
const GUARD = 3;

test.each([
  ['before the finale', 0, false, 'corroded_noir', 1],
  ['after the finale', 0, true, 'corroded_noir', 27],
  ['before the finale', 1, false, 'sodium_lightbox', 7],
  ['after the finale', 1, true, 'sodium_lightbox', 27],
] as const)(
  '%s, outpost at depth %i: a level 27 character meets enemies of the right level',
  async (_when, depth, finaleBossDefeated, zoneId, level) => {
    const save = saveAt(depth, { cleared: 3, signed: true, level: 27, finaleBossDefeated });
    await withSavedGame(save, storyWithEnding(finaleBossDefeated ? 'quiet' : ''), async ({ game, sim }) => {
      game.setActions({
        commands: [
          depth === 0 ? { type: 'deploy_sector1_zone', zoneId } : { type: 'deploy_sector2_zone', zoneId },
        ] as never,
      });
      await game.frame();
      await game.frame();
      expect(game.snapshot().scene).not.toBe('hub');
      game.step(5);
      const levels = [...sim.world.query(Enemy)].map((e) => enemyFightLevel(sim, e) ?? 0);
      expect(levels.length).toBeGreaterThan(100);
      expect(Math.min(...levels)).toBeGreaterThanOrEqual(Math.max(1, level - SPREAD));
      expect(Math.max(...levels)).toBeLessThanOrEqual(level + GUARD);
      expect(levels.filter((l) => l > level + SPREAD).length).toBeLessThanOrEqual(1);
      expect(new Set(levels).size).toBeGreaterThan(1);
    });
  },
  120_000,
);
