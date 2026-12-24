/** An answer in a talk: the story goes on, and what it means for the two meters reaches the simulation. */
import type { Command } from '../../../sim/world/actions';
import type { GameModules } from '../../modules';

export function createStoryIntent(deps: {
  modules: Pick<GameModules, 'narrator'>;
  command(cmd: Command): void;
}): (index: number) => void {
  return (index) => {
    const { narrator } = deps.modules;
    narrator?.choose?.(index);
    const deltas = narrator?.consumeFactionDeltas?.();
    if (!deltas || (deltas.complianceDelta === 0 && deltas.frictionDelta === 0)) return;
    const { complianceDelta, frictionDelta } = deltas;
    deps.command({ type: 'meters', complianceDelta, frictionDelta });
  };
}
