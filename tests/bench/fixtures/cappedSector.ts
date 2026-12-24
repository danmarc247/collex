/** The fullest floors with every enemy awake. `cappedSector.bench.ts` bundles this file before it runs it. */
import { type Actions, noActions } from '../../../src/sim/actions';
import { createSim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { Enemy, Player } from '../../../src/sim/traits';

export { MAX_SPAWNS } from '../../../src/sim/level/tuning';

export interface Fight {
  /** One step. The hero runs in circles and cannot die. */
  drive(): void;
  awake(): number;
}

export function fullFloor(scene: 'stacks' | 'foundry', depth: number): Fight {
  const sim = createSim({ seed: 7, scene, depth, skipPrologue: true }) as SimInternal;
  for (const e of sim.world.query(Enemy)) {
    const E = e.get(Enemy);
    if (E) e.set(Enemy, { ...E, awake: true, state: 'chase' });
  }
  const a: Actions = noActions();
  let t = 0;
  return {
    drive() {
      t++;
      a.moveX = Math.sin(t / 40);
      a.moveZ = Math.cos(t / 40);
      const P = sim.player?.get(Player);
      if (P) sim.player?.set(Player, { ...P, iframes: 1e9 });
      step(sim, a);
    },
    awake: () => sim.world.query(Enemy).filter((e) => e.get(Enemy)?.awake).length,
  };
}
