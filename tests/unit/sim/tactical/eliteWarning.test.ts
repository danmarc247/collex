/** Spec tactical-combat: every strike of an elite warns for 39 to 54 steps, thrown canisters longer. */
import { expect, test } from 'vitest';
import {
  type EnemyLiveState,
  getEnemyLiveState,
  setEnemyLiveState,
} from '../../../../src/sim/systems/combat';
import { HIT_LIMITS } from '../../../../src/sim/systems/hitLimits';
import { warnStepsAgainst } from '../../../../src/sim/systems/levelGap';
import { ENEMY } from '../../../../src/sim/tuning';
import { Health } from '../../../../src/sim/world/traits';
import { actions, invulnerable, ofType, placePlayer, refSim, run, spawn } from '../helpers';

const BODIES = [
  { kind: 'standin' },
  { kind: 'runner' },
  { kind: 'enforcer' },
  { kind: 'heretic' },
  { kind: 'drone' },
  { kind: 'heretic', archetype: 'foundry_smelter' },
  { kind: 'runner', archetype: 'ferrofluid_hound' },
  { kind: 'drone', archetype: 'sodium_arc_drone' },
  { kind: 'enforcer', archetype: 'slag_brute' },
] as const;

const liveState: EnemyLiveState = {
  spawnLevel: 10,
  frozenAtSpawn: true,
  role: 'elite',
  category: 'rare',
  affixes: [],
  strippedByAntiClump: false,
  affixHpMult: 1,
  affixDamageMult: 1,
  affixSpeedMult: 1,
  affixArmorBonus: 0,
  baseHpMult: 1,
} as unknown as EnemyLiveState;

function firstMarks(body: (typeof BODIES)[number], elite: boolean, level = 10) {
  const sim = refSim();
  placePlayer(sim, 12, 12);
  const e = spawn(sim, body.kind, 12, 14, { elite, awake: true, level });
  if ('archetype' in body)
    setEnemyLiveState(sim.world, e, {
      ...liveState,
      ...getEnemyLiveState(sim.world, e),
      archetypeId: body.archetype,
    });
  e.set(Health, { hp: 1e7, max: 1e7 });
  const log = run(sim, actions(), 400, () => invulnerable(sim, 10));
  return ofType(log, 'telegraph').map((l) => l.ev.steps);
}

test.each(BODIES)('an elite $kind $archetype warns long enough to react', (body) => {
  const marks = firstMarks(body, true);
  expect(marks.length).toBeGreaterThan(0);
  const thrown = body.kind === 'heretic' && !('archetype' in body);
  for (const steps of marks) {
    expect(steps).toBeGreaterThanOrEqual(39);
    // The marker of a canister also runs while it flies. It was as long before.
    expect(steps).toBeLessThanOrEqual(thrown ? 24 + ENEMY.canisterSteps : 54);
  }
});

test('lesser enemies and bosses keep their warnings', () => {
  expect(firstMarks({ kind: 'standin' }, false, 1)).toContain(20);
  const sim = refSim();
  const boss = spawn(sim, 'understudy', 12, 12, { elite: true });
  expect(warnStepsAgainst(sim, boss, 1000, 1)).toBe(HIT_LIMITS.heavyWarnSteps);
});
