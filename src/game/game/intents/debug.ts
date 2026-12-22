/** The debug panel: switches of the running game, and sandbox commands for the simulation. */
import type { Command } from '../../../sim/actions';
import { describeDebugCommand } from '../../../sim/debugSandbox';
import type { Sim } from '../../../sim/sim';
import type { CameraRig } from '../../camera';
import type { CollapseController } from '../../collapse';
import type { Flow } from '../../flow';
import type { DebugAction } from '../../hud/state';
import type { StatsOverlay } from '../../hud/statsOverlay';
import type { HeroPosition } from '../heroPosition';

export interface DebugIntent {
  /** Does what the panel asks for and says what happened. */
  act(action: DebugAction): string;
  /** Decay of the interface set by hand, or null for the usual one. */
  readonly decay: number | null;
}

export function createDebugIntent(deps: {
  sim: Sim;
  flow: Flow;
  rig: Pick<CameraRig, 'startFlyby'>;
  command(cmd: Command): void;
  // Created after the HUD, which needs this intent.
  collapse(): Pick<CollapseController, 'start'>;
  statsOverlay(): Pick<StatsOverlay, 'toggle'>;
  hero(): HeroPosition;
}): DebugIntent {
  const { sim, flow, command } = deps;
  /** Mirror of the sim's god mode; the sim applies it in step(). */
  let godMode = false;
  let decay: number | null = null;
  const leaveTitle = (): void => {
    if (flow.state === 'title') flow.send({ type: 'START' });
  };

  return {
    get decay() {
      return decay;
    },
    act(action) {
      switch (action.type) {
        case 'toggle_god':
          godMode = !godMode;
          command({ type: 'god_mode', on: godMode });
          return `God Mode ${godMode ? 'ENABLED' : 'DISABLED'}`;
        case 'toggle_stats':
          return `Stats-GL Overlay ${deps.statsOverlay().toggle() ? 'SHOWN' : 'HIDDEN'}`;
        case 'trigger_collapse':
          leaveTitle();
          deps.collapse().start();
          return 'Triggered Collapse Sequence';
        case 'trigger_flyby': {
          const p = deps.hero().at(1);
          deps.rig.startFlyby(p.x, p.z);
          return 'Triggered Zone Entry Architectural Fly-By';
        }
        case 'set_decay':
          decay = action.value;
          return decay === null
            ? 'UI Decay restored to automatic'
            : `UI Decay forced to ${Math.round(decay * 100)}%`;
        default: {
          // Sandbox actions are sim commands: queued here, applied inside the next step().
          const message = describeDebugCommand(sim, action);
          command(action);
          // The level event of that step fades and rebuilds the views.
          if (action.type === 'deploy_scene') leaveTitle();
          return message;
        }
      }
    },
  };
}
