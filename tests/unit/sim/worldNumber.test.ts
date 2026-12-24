/** The simulation depends on seed and input only, not on how many simulations are alive (Collex-iy2p). */
import { afterEach, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { getEnemyLiveState } from '../../../src/sim/systems/combat';
import { deploySector2Zone, deploySector3Zone } from '../../../src/sim/systems/flow';
import { ensureSector2State } from '../../../src/sim/systems/flowState';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health } from '../../../src/sim/world/traits';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

const PLACES = {
  foundry: () => createSim({ seed: 7, scene: 'foundry' }),
  amber_dew: () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    for (const zone of Object.values(ensureSector2State(sim).progress.zones))
      Object.assign(zone, { status: 'cleared' });
    expect(deploySector2Zone(sim, 'amber_dew').ok).toBe(true);
    return sim;
  },
  bloom_gallery: () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    expect(deploySector3Zone(sim, 'bloom_gallery', { ignoreZoneLocks: true }).ok).toBe(true);
    return sim;
  },
};

function enemies(place: keyof typeof PLACES) {
  const sim = PLACES[place]() as SimInternal;
  sims.push(sim);
  step(sim, noActions());
  return [...sim.world.query(Enemy)].map((e) => {
    const live = getEnemyLiveState(sim.world, e);
    return { level: live?.spawnLevel, affixes: live?.affixes, health: e.get(Health)?.max };
  });
}

test.each(Object.keys(PLACES) as (keyof typeof PLACES)[])(
  'the enemies of %s are the same while another simulation is alive',
  (place) => {
    const alone = enemies(place);
    expect(alone.length).toBeGreaterThan(5);
    for (const enemy of alone) expect(enemy.level).toBeGreaterThan(0);
    expect(enemies(place)).toEqual(alone);
  },
);
