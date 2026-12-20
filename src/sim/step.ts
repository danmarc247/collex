import type { Actions } from './actions';
import { applyDebugCommand, godStep, isDebugCommand } from './debugSandbox';
import { applyEconomyCommand } from './economy';
import { updateFlow } from './nav';
import type { Sim } from './sim';
import { ailmentStep, applyAilmentBuildup } from './systems/ailments';
import { corpseStep } from './systems/combat';
import { enemyStep } from './systems/enemies';
import {
  interactStep,
  loadLevel,
  refreshStats,
  restockLevel,
  simCommand,
  updateNear,
  vendorStock,
} from './systems/flow';
import { inventory, must, run, type SimInternal } from './systems/internal';
import { pickupStep } from './systems/loot';
import { decoyStep, pendingHitStep, playerStep, stimStep } from './systems/player';
import { projectileStep } from './systems/projectiles';
import { explosionStep } from './systems/props';
import { ratingStep } from './systems/rating';
import { Clock, Facing, Position, PrevPosition } from './traits';

export type { SimSummary } from './sim';
export { STEP } from './sim';

/** Copies current transforms into the previous ones, for render interpolation. */
function copyPrev(sim: SimInternal): void {
  sim.world.query(Position, PrevPosition).updateEach(
    ([p, pp]) => {
      pp.x = p.x;
      pp.z = p.z;
    },
    { changeDetection: 'never' },
  );
  sim.world.query(Facing).updateEach(
    ([f]) => {
      f.prev = f.angle;
    },
    { changeDetection: 'never' },
  );
}

function commands(sim: SimInternal, actions: Actions): void {
  if (actions.commands.length === 0) return;
  const queue = actions.commands.splice(0, actions.commands.length);
  for (const cmd of queue) {
    // Debug console commands apply in any flow state, as the console always could.
    if (cmd.type === 'god_mode') {
      sim.god = cmd.on;
      continue;
    }
    if (isDebugCommand(cmd)) {
      applyDebugCommand(sim, cmd);
      sim.statsDirty = true;
      continue;
    }
    const flow = run(sim.world).flow;
    if (flow === 'dead' && cmd.type !== 'respawn') continue;
    if (cmd.type === 'apply_ailment') {
      applyAilmentBuildup(sim, cmd.ailment, cmd.amount);
      continue;
    }
    updateNear(sim);
    if (simCommand(sim, cmd)) continue;
    const r = run(sim.world);
    applyEconomyCommand(cmd, {
      inv: inventory(sim.world),
      stock: vendorStock(sim),
      rng: sim.rng.loot,
      near: r.nearStation,
      events: sim.events,
      level: restockLevel(sim),
      friction: r.friction,
    });
    sim.statsDirty = true;
  }
}

/** Deploys straight into a sector (e.g. from the title screen), bypassing hub gate proximity. */
export function deployToSector(sim: Sim, scene: 'tenement' | 'foundry' | 'stacks', depth = 0): void {
  const s = sim as SimInternal;
  s.events.length = 0;
  loadLevel(s, scene, scene === 'stacks' ? Math.max(1, depth) : depth);
}

/**
 * One fixed simulation step (1/60 s; `dt` is ignored). Clears `sim.events` first, consumes
 * `actions.commands` and clears `actions.moveTo` on arrival or key input.
 */
export function step(sim: Sim, actions: Actions, _dt?: number): void {
  const s = sim as SimInternal;
  s.events.length = 0;
  s.traveled = false;
  const clock = must(s.world.get(Clock));
  s.world.set(Clock, { seed: clock.seed, tick: clock.tick + 1 });
  copyPrev(s);
  commands(s, actions);
  if (s.statsDirty) refreshStats(s);
  // Before playerStep, so a decoy dropped this step keeps its full lifetime (gone at T + 121).
  decoyStep(s);
  playerStep(s, actions);
  if (s.player) {
    const p = must(s.player.get(Position));
    updateFlow(s.nav, p.x, p.z);
  }
  enemyStep(s);
  projectileStep(s);
  pendingHitStep(s);
  explosionStep(s);
  corpseStep(s);
  pickupStep(s);
  stimStep(s);
  ailmentStep(s);
  ratingStep(s);
  updateNear(s);
  interactStep(s, actions);
  godStep(s);
}
