import { createSim, destroySim, type SimInternal } from './create';
import { enemyStep, initializeLiveEnemies, playerStep, spawnEnemy } from './systems';
import { noActions } from './world/actions';
import { Position, Run } from './world/traits';

/** Exercise the first swing, drops and rewards while loading. Never advance the live world. */
export function warmCombat(): number {
  const sim = createSim({ scene: 'reference', seed: 7, skipPrologue: true }) as SimInternal;
  try {
    const at = sim.player?.get(Position);
    if (!at) return 0;
    for (let i = 0; i < 8; i++) {
      spawnEnemy(sim, 'standin', at.x + 1, at.z + (i - 4) * 0.1, {
        level: 1,
        pack: 1,
        elite: i === 0,
        hpMult: 0,
      });
    }
    initializeLiveEnemies(sim);
    enemyStep(sim);
    const actions = noActions();
    actions.attack = true;
    actions.aimX = at.x + 1;
    actions.aimZ = at.z;
    playerStep(sim, actions);
    for (let i = 0; i < sim.p.windup; i++) playerStep(sim, actions);
    return sim.world.get(Run)?.kills ?? 0;
  } finally {
    destroySim(sim);
  }
}
