/** Every body and archetype a foundry floor can spawn attacks a player who stands next to it (Collex-d0pw). */
import { expect, test } from 'vitest';
import { sector2ProgressionOps } from '../../../src/sim/content/adapters/sector2Adapter';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { actions, placePlayer, spawn } from './helpers';

const SEEDS = 20;
const LIMIT_STEPS = 180;
const FOUNDRY = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;
const KINDS: readonly EnemyKind[] = ['standin', 'runner', 'drone', 'enforcer', 'heretic', 'understudy'];

interface Pair {
  kind: EnemyKind;
  species?: string;
  elite: boolean;
}

const pairs: Pair[] = KINDS.flatMap((kind) => [
  { kind, elite: false },
  { kind, elite: true },
]);
for (const zone of FOUNDRY) {
  const eco = TILESET_ECOLOGIES[zone];
  if (!eco) throw new Error(zone);
  for (const s of [...eco.swarm, ...eco.core, ...eco.heavy, ...eco.elite])
    pairs.push({ kind: s.baseKind, species: s.id, elite: s.tier === 'elite' });
}

/** Steps until the enemy starts an attack; the limit when it never does. */
function stepsToAttack(pair: Pair, seed: number, foundry: boolean): number {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  try {
    placePlayer(sim, 12, 12);
    const e = spawn(sim, pair.kind, 14.2, 12, { awake: true, elite: pair.elite });
    if (foundry) {
      const [meta] = sector2ProgressionOps.buildSpawnMetadata(
        'sodium_lightbox',
        [{ entity: e as number, ...pair, x: 14.2, z: 12, level: 1 }],
        seed,
      );
      if (!meta) throw new Error('no metadata');
      sim.sector2EntityMeta = { [e as number]: meta };
    }
    for (let i = 0; i < LIMIT_STEPS; i++) {
      step(sim, actions());
      if (sim.events.some((ev) => ev.type === 'telegraph' && ev.entity === (e as number))) return i;
    }
    return LIMIT_STEPS;
  } finally {
    destroySim(sim);
  }
}

test.each([true, false])(
  'every kind and archetype starts an attack within 3 s (foundry: %s)',
  (foundry) => {
    const silent: string[] = [];
    for (const pair of pairs)
      for (let seed = 1; seed <= SEEDS; seed++)
        if (stepsToAttack(pair, seed, foundry) >= LIMIT_STEPS)
          silent.push(`${pair.kind}/${pair.species ?? '-'}/${pair.elite} seed ${seed}`);
    expect(silent).toEqual([]);
  },
  120_000,
);
