import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../../src/sim/create';
import { step } from '../../../../src/sim/step';
import { getLiveBossState } from '../../../../src/sim/systems/bossChoreography';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import { HIT_LIMITS } from '../../../../src/sim/systems/hitLimits';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import type { ContractId } from '../../../../src/sim/systems/replayContracts';
import { noActions } from '../../../../src/sim/world/actions';
import { Health } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, descentOf, killAll, summonBoss } from '../../fixtures/campaignRun';
import { setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

/** The first attacks of the Zone boss in one phase, as they are announced to the player. */
function attacks(zoneId: string, contracts: ContractId[], count: number) {
  const sim = createSim({
    seed: 7,
    scene: 'hub',
    save: saveAt(4, { cleared: 3, level: 27 }),
  }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  for (;;) {
    const d = descentOf(sim);
    if (!d || d.currentFloor >= d.totalFloors) break;
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  const seen: { pattern: string; warning: number }[] = [];
  let last = -1;
  for (let i = 0; i < 6000 && seen.length < count; i++) {
    // The player only watches.
    sim.player?.set(Health, { hp: 1e6, max: 1e6 });
    step(sim, noActions());
    const state = getLiveBossState(sim.world, boss);
    const attack = state?.activeAttackTelegraph?.attack;
    if (!attack || attack.attackIndex === last) continue;
    last = attack.attackIndex;
    expect(state?.phase).toBe(1);
    seen.push({ pattern: state?.activeAct2Pattern ?? attack.pattern, warning: attack.windupTicks });
  }
  return seen;
}

describe.each(CAMPAIGN_ZONES.map((z) => z.id))('%s', (zone) => {
  test('Recursion: another order of attacks, each comes back once, none with a shorter warning', () => {
    const plain = attacks(zone, [], 8);
    const got = attacks(zone, ['recursion'], 8);
    expect(got).toHaveLength(8);
    expect(got.map((a) => a.pattern)).not.toEqual(plain.map((a) => a.pattern));
    for (let i = 0; i < got.length; i += 2) expect(got[i + 1]?.pattern).toBe(got[i]?.pattern);
    for (const a of got) expect(a.warning).toBeGreaterThanOrEqual(HIT_LIMITS.heavyWarnSteps);
  });
});
