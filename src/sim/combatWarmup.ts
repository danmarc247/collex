import { createSim, destroySim, type SimInternal } from './create';
import { step } from './step';
import { spawnEnemy } from './systems';
import { noActions } from './world/actions';
import { bossDirection } from './world/bossRoute';
import { invalidateFlow, updateFlow } from './world/nav';
import { Position, Run } from './world/traits';

let sessionCombatWarmed = false;

/** True once Title-screen idle warmup has already exercised the combat JIT paths this session. */
export function isCombatWarmed(): boolean {
  return sessionCombatWarmed;
}

/** Runs `warmCombat()` at most once per session (used by Title idle preloading). */
export function warmCombatOnce(): number {
  if (sessionCombatWarmed) return 0;
  const kills = warmCombat();
  sessionCombatWarmed = true;
  return kills;
}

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
    actions.attack = true;
    const totalSteps = 84;
    for (let i = 0; i < totalSteps; i++) {
      if (i === 0) {
        for (const kind of ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const) {
          actions.commands.push({ type: 'spawn_enemy', kind, count: 5, radius: 1.8 });
          actions.commands.push({ type: 'spawn_enemy', kind, count: 1, radius: 1.8, elite: true });
        }
        actions.commands.push({ type: 'god_mode', on: true }, { type: 'weaken_enemies' });
      }
      const dir = i % 28 < 14 ? 1 : -1;
      actions.aimX = at.x + dir;
      actions.aimZ = at.z;
      actions.moveTo = { x: at.x + dir, z: at.z };
      step(sim, actions);
    }
    // The first way a boss looks for, also after cover breaks, falls into a single step.
    for (let i = 0; i < 40; i++) {
      invalidateFlow(sim.nav);
      updateFlow(sim.nav, at.x, at.z);
      bossDirection(sim.nav, at.x + 1, at.z, { x: 0, z: 0 });
    }
    return sim.world.get(Run)?.kills ?? 0;
  } finally {
    destroySim(sim);
  }
}
