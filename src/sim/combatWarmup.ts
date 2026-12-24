import { createSim, destroySim, type SimInternal } from './create';
import { step } from './step';
import { spawnEnemy } from './systems';
import { noActions } from './world/actions';
import { Position, Run } from './world/traits';

/** Exercise movement, the first swing, drops and rewards while loading. Never advance the live world. */
export function warmCombat(): number {
  const sim = createSim({ scene: 'reference', seed: 7, skipPrologue: true }) as SimInternal;
  try {
    const at = sim.player?.get(Position);
    if (!at) return 0;
    // Level one in the reference room deliberately skips campaign enemy initialization.
    sim.world.set(Run, { level: 2 });
    // Keep a weak target in reach while the surrounding pack closes in.
    spawnEnemy(sim, 'standin', at.x + 1, at.z, { level: 1, pack: 1, elite: false, hpMult: 0 });
    const actions = noActions();
    for (const kind of ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const) {
      actions.commands.push({ type: 'spawn_enemy', kind, count: 5, radius: 3 });
      actions.commands.push({ type: 'spawn_enemy', kind, count: 2, radius: 3, elite: true });
    }
    actions.attack = true;
    actions.aimX = at.x + 1;
    actions.aimZ = at.z;
    step(sim, actions);
    const steps = sim.p.windup + 3;
    for (let i = 0; i < steps; i++) step(sim, actions);
    return sim.world.get(Run)?.kills ?? 0;
  } finally {
    destroySim(sim);
  }
}
