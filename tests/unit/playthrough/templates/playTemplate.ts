/**
 * Plays the template characters of the Debug console through the Zone of their level. Same commands as
 * its buttons, then ordinary actions only. `npm run test:playthrough` plays all 21 templates; the unit
 * tests play a quick selection.
 */
import { describe, expect, test } from 'vitest';
import { destroyLocalSession, startLocalSession } from '../../../../src/game/contracts/simTransport';
import { DEBUG_LEVELS, DEBUG_WEAPONS, type DebugLevel } from '../../../../src/shared/debugBuilds';
import type { ChassisProfileId } from '../../../../src/sim/systems/chassisProfiles';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { FINALE_ZONE, ROUTE } from '../../fixtures/campaignRoute';
import { ScriptedPlayer } from '../campaign/scriptedPlayer';
import { type Try, tryZone } from '../campaign/visit';

/** One seed per attempt: a new character on a new map. */
const ATTEMPT_SEEDS = [7, 11, 23];
const ATTEMPT_STEPS = 60 * 60 * 45;
const TIMEOUT_MS = 10 * 60_000;

/** The hardest Zone that is not above the character's level; the finale at 30. */
export function zoneFor(level: DebugLevel): string {
  if (level === 30) return FINALE_ZONE;
  const zone = ROUTE.flatMap((stop) => stop.zones).findLast((z) => z.level <= level);
  if (!zone) throw new Error(`no Zone for level ${level}`);
  return zone.id;
}

export function playTemplate(profile: ChassisProfileId, level: DebugLevel, seed: number): Try {
  const sim = startLocalSession({ seed, scene: 'hub', skipPrologue: true }) as SimInternal;
  try {
    const player = new ScriptedPlayer(sim, DEBUG_WEAPONS[profile]);
    player.play((a) => a.commands.push({ type: 'debug_build', profile, level }));
    return tryZone(player, { type: 'debug_jump', destination: zoneFor(level) }, ATTEMPT_STEPS);
  } finally {
    destroyLocalSession(sim);
  }
}

const report = (seed: number, t: Try) =>
  `seed ${seed}: ${t.end} on floor ${t.floor} after ${(t.steps / 3600).toFixed(1)} min, ${t.kills} kills` +
  `${t.killedBy ? `, killed by ${t.killedBy}` : ''}${t.lostAt ? `, ${t.lostAt}` : ''}`;

/** `quick`: the levels that also run with the unit tests. */
export function describeTemplates(profile: ChassisProfileId, quick: readonly DebugLevel[]): void {
  const levels = process.env.PLAYTHROUGH === 'all' ? DEBUG_LEVELS : quick;
  describe(`${profile} templates finish the Zone of their level`, () => {
    test.each(levels.map((level) => [level, zoneFor(level)] as const))(
      'level %i in %s',
      (level) => {
        const failed: string[] = [];
        for (const seed of ATTEMPT_SEEDS) {
          const attempt = playTemplate(profile, level, seed);
          if (attempt.end === 'clear') {
            expect(attempt.bosses.at(-1)).toMatchObject({ zoneBoss: true, dead: true });
            if (failed.length > 0) console.info(`${profile} ${level} needed ${failed.length + 1}`, failed);
            return;
          }
          failed.push(report(seed, attempt));
        }
        expect.fail(failed.join('\n'));
      },
      TIMEOUT_MS,
    );
  });
}
