/** One step of the simulation: queued commands go in, events are kept for the next rendered frame. */
import type { Actions, Command } from '../../sim/world/actions';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import { localSession } from '../contracts/simTransport';
import { finaleCommands } from '../finale';
import { placeLabel } from '../placeLabel';
import type { HubAccess } from './hubAccess';
import type { LevelViews } from './levelViews';
import type { GameModules } from './modules';
import type { WorldTerminal } from './worldTerminal';

export interface SimSteps {
  purchase(command: Extract<Command, { type: 'buy' | 'buyback' }>): boolean;
  run(actions: Actions): void;
  /** Everything that happened since the last call. The array is used again after the next call. */
  takeEvents(): readonly SimEvent[];
}

export function createSimSteps(deps: {
  sim: Sim;
  /** Commands from HUD, story and input; emptied into the next step. */
  queue: Command[];
  openStation?: () => Actions['openStation'];
  terminal: Pick<WorldTerminal, 'tryActivate'>;
  hubAccess: Pick<HubAccess, 'openNearStation' | 'levelChanged'>;
  levels: Pick<LevelViews, 'travelling' | 'travel'>;
  modules: Pick<GameModules, 'narrator'>;
  persist(): void;
  autoPickupScrip?(): boolean;
}): SimSteps {
  const { sim, queue, terminal, hubAccess, levels, modules } = deps;
  const session = localSession(sim);
  let fresh: SimEvent[] = [];
  let taken: SimEvent[] = [];

  const onLevel = (e: Extract<SimEvent, { type: 'level' }>): void => {
    deps.persist(); // the save names the floor to go on from
    hubAccess.levelChanged(e.scene);
    if (!levels.travelling) void levels.travel(placeLabel(e.scene, e.depth, sim.level.zoneId));
  };

  return {
    purchase(command) {
      const { ok } = session.transact(command, (event) => fresh.push(event));
      if (ok) deps.persist();
      return ok;
    },
    run(a) {
      const finaleCmds = finaleCommands(sim, modules.narrator);
      for (let i = 0; i < finaleCmds.length; i++) a.commands.push(finaleCmds[i] as Command);
      if (queue.length > 0) {
        for (let i = 0; i < queue.length; i++) a.commands.push(queue[i] as Command);
        queue.length = 0;
      }
      if (a.interact && !hubAccess.openNearStation() && terminal.tryActivate()) a.interact = false;
      if (deps.autoPickupScrip) a.autoPickupScrip = deps.autoPickupScrip();
      if (deps.openStation) a.openStation = deps.openStation();
      const { events, targetCleared } = session.advance(a);
      a.commands.length = 0;
      if (targetCleared) a.moveTo = null;
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (!e) continue;
        fresh.push(e);
        if (e.type === 'playerDeath') deps.persist(); // closing the game now must not undo the death
        if (e.type === 'outpost_repair') deps.persist(); // a repair is chosen once and cannot be undone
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
