import { expect, test } from 'vitest';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { getLiveBossState, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { makeSim, must } from './helpers';

/** What it sounds like, how it dies and what the intercom says about it follow from the identity. */
const ZONES = [
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
];

test.each(ZONES)('the boss of %s is not taken for a boss of Sector I', (zoneId) => {
  const sim = makeSim({ scene: 'reference' }) as SimInternal;
  const boss = spawnEnemy(sim, 'understudy', 0, 0, { pack: 1, elite: false, level: 1, angle: 0 });
  registerLiveBoss(sim, boss, { zoneId });
  const own = must(TILESET_ECOLOGIES[zoneId]).boss;
  expect(getLiveBossState(sim.world, boss)).toMatchObject({
    bossArchetype: own.archetype,
    bossName: own.name,
  });
});

test('the last boss is the Pale Sovereign', () => {
  const sim = makeSim({ scene: 'reference' });
  enterFinale(sim, { freeRoam: true, chapterTold: true, sovereignRisen: true });
  const boss = must(must(finaleRuntime(sim)).boss);
  expect(getLiveBossState(sim.world, boss)).toMatchObject({
    bossArchetype: 'pale_sovereign',
    bossName: 'THE PALE SOVEREIGN',
  });
});
