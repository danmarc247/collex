import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../../src/sim/create';
import { CAMPAIGN_TO_ACT2_AFFIX, ENEMY_AFFIX_IDS } from '../../../../src/sim/enemies/enemyAffixes';
import { getEnemyLiveState } from '../../../../src/sim/systems/combat/enemyState';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import type { ContractId } from '../../../../src/sim/systems/replayContracts';
import { CORRUPT_PARTNERS } from '../../../../src/sim/systems/replayContracts/corruption';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, enemiesOf } from '../../fixtures/campaignRun';
import { setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function modifiers(zoneId: string, contracts: ContractId[]) {
  const save = saveAt(4, { cleared: 3, level: 27 });
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  return enemiesOf(sim).map((e) => {
    const live = getEnemyLiveState(sim.world, e);
    return { affixes: live?.affixes ?? [], act2: live?.act2Affixes ?? [] };
  });
}

describe('Corruption', () => {
  test('every pair is two different modifiers with a sign of their own, and none adds a death blast', () => {
    for (const id of ENEMY_AFFIX_IDS) {
      expect(CORRUPT_PARTNERS[id].length).toBeGreaterThan(0);
      for (const other of CORRUPT_PARTNERS[id]) {
        expect(other).not.toBe(id);
        expect(other).not.toBe('volatile_core');
        expect(CAMPAIGN_TO_ACT2_AFFIX[other], `${id}+${other}`).not.toBe(CAMPAIGN_TO_ACT2_AFFIX[id]);
      }
    }
  });

  test.each(['corroded_noir', 'ferrofluid_forge', 'polarized_prism', 'splintered_web'])(
    '%s: modified enemies carry compatible pairs, nobody else gets one',
    (zone) => {
      const plain = modifiers(zone, []);
      const got = modifiers(zone, ['corruption']);
      expect(got).toHaveLength(plain.length);
      let pairs = 0;
      got.forEach(({ affixes, act2 }, i) => {
        const old = plain[i]?.affixes ?? [];
        if (old.length !== 1) {
          expect(affixes).toEqual(old);
          return;
        }
        pairs++;
        const first = old[0] as (typeof ENEMY_AFFIX_IDS)[number];
        expect(affixes).toHaveLength(2);
        expect(affixes[0]).toBe(first);
        expect(CORRUPT_PARTNERS[first]).toContain(affixes[1]);
        if (zone === 'ferrofluid_forge') expect(act2).toHaveLength(2);
      });
      expect(pairs).toBeGreaterThan(4);
    },
  );
});
