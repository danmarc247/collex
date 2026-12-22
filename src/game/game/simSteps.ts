/** One step of the simulation: queued commands go in, events are kept for the next rendered frame. */
import type { Actions, Command } from '../../sim/actions';
import type { SimEvent } from '../../sim/events';
import type { Sim } from '../../sim/sim';
import { step } from '../../sim/step';
import { finaleCommands } from '../finale/finaleLink';
import type { GameModules } from '../modules';
import { placeLabel } from '../placeLabel';
import type { HubAccess } from './hubAccess';
import type { LevelViews } from './levelViews';
import type { WorldTerminal } from './worldTerminal';

export interface SimSteps {
  run(actions: Actions): void;
  /** Everything that happened since the last call. The array is used again after the next call. */
  takeEvents(): readonly SimEvent[];
}

export function createSimSteps(deps: {
  sim: Sim;
  /** The narrator loads after the game: read it anew each time. */
  modules: Pick<GameModules, 'narrator'>;
  /** Commands from HUD, story and input; emptied into the next step. */
  queue: Command[];
  terminal: Pick<WorldTerminal, 'tryActivate'>;
  hubAccess: Pick<HubAccess, 'openNearStation' | 'levelChanged'>;
  levels: Pick<LevelViews, 'travelling' | 'travel'>;
  persist(): void;
}): SimSteps {
  const { sim, queue, terminal, hubAccess, levels } = deps;
  let fresh: SimEvent[] = [];
  let taken: SimEvent[] = [];

  const onLevel = (e: Extract<SimEvent, { type: 'level' }>): void => {
    deps.persist(); // the save names the floor to go on from
    hubAccess.levelChanged(e.scene);
    if (!levels.travelling) void levels.travel(placeLabel(e.scene, e.depth, sim.level.zoneId));
  };

  return {
    run(a) {
      a.commands.push(...finaleCommands(sim, deps.modules.narrator));
      if (queue.length > 0) {
        for (const cmd of queue) a.commands.push(cmd);
        queue.length = 0;
      }
      if (a.interact && !hubAccess.openNearStation() && terminal.tryActivate()) a.interact = false;
      step(sim, a);
      for (const e of sim.events) {
        fresh.push(e);
        if (e.type === 'playerDeath') deps.persist(); // closing the game now must not undo the death
        if (e.type === 'level') onLevel(e);
      }
      a.dodge = false;
      a.interact = false;
    },
    takeEvents() {
      const events = fresh;
      fresh = taken;
      fresh.length = 0;
      taken = events;
      return events;
    },
  };
}
