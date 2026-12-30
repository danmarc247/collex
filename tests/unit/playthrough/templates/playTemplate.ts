/**
 * Plays the template characters of the Debug console through the Zone of their level. Same commands as
 * its buttons, then ordinary actions only. `npm run test:playthrough` plays all 21 templates; the unit
 * tests play a quick selection.
 */
import { describe, expect, test } from 'vitest';
import { destroyLocalSession, startLocalSession } from '../../../../src/game/contracts/simTransport';
import { DEBUG_LEVELS, DEBUG_WEAPONS, type DebugLevel } from '../../../../src/shared/debugBuilds';
import type { ChassisProfileId } from '../../../../src/sim/systems/chassisProfiles';
import { refreshStats } from '../../../../src/sim/systems/flow';
import { inventory, type SimInternal } from '../../../../src/sim/systems/internal';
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

/** The first Zone at least 5 levels above the character. Spec: level-gap. */
export function zoneAhead(level: DebugLevel): string {
  const zone = ROUTE.flatMap((stop) => stop.zones).find((z) => z.level >= level + 5);
  if (!zone) throw new Error(`no Zone 5 levels above ${level}`);
  return zone.id;
}

export function playTemplate(
  profile: ChassisProfileId,
  level: DebugLevel,
  seed: number,
  zone = zoneFor(level),
): Try {
  const sim = startLocalSession({ seed, scene: 'hub', skipPrologue: true }) as SimInternal;
  try {
    const issued = inventory(sim.world).equipped.weapon;
    const player = new ScriptedPlayer(sim, level === 1 ? 'halberd' : DEBUG_WEAPONS[profile]);
    player.play((a) => a.commands.push({ type: 'debug_build', profile, level }));
    // The button gives no gear at level 1. In play every new character owns the issue hammer.
    if (level === 1) {
      inventory(sim.world).equipped.weapon = issued;
      refreshStats(sim);
    }
    return tryZone(player, { type: 'debug_jump', destination: zone }, ATTEMPT_STEPS);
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

/** Levels whose templates must not finish a Zone 5 levels ahead. */
const AHEAD_LEVELS = [1, 5, 10, 15, 20] as const satisfies readonly DebugLevel[];

/** The time limit of an attempt counts as not beaten: endless dodging and chipping may still win. */
export function describeTooEarly(profile: ChassisProfileId, quick: readonly DebugLevel[]): void {
  const levels = AHEAD_LEVELS.filter((l) => process.env.PLAYTHROUGH === 'all' || quick.includes(l));
  describe(`${profile} templates do not finish a Zone 5 levels ahead`, () => {
    test.each(levels.map((level) => [level, zoneAhead(level)] as const))(
      'level %i in %s',
      (level, zone) => {
        const seed = ATTEMPT_SEEDS[0] ?? 7;
        const attempt = playTemplate(profile, level, seed, zone);
        expect(attempt.end, report(seed, attempt)).not.toBe('clear');
      },
      TIMEOUT_MS,
    );
  });
}
