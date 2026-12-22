/** An answer in a talk: the story goes on, and what it means for the two meters reaches the simulation. */
import type { Command } from '../../../sim/actions';
import type { GameModules, Narrator } from '../../modules';

type Deltas = { complianceDelta: number; frictionDelta: number };

export function createStoryIntent(deps: {
  modules: Pick<GameModules, 'narrator'>;
  command(cmd: Command): void;
}): (index: number) => void {
  return (index) => {
    const { narrator } = deps.modules;
    narrator?.choose?.(index);
    const deltas = (
      narrator as (Narrator & { consumeFactionDeltas?(): Deltas }) | null
    )?.consumeFactionDeltas?.();
    if (!deltas || (deltas.complianceDelta === 0 && deltas.frictionDelta === 0)) return;
    const { complianceDelta, frictionDelta } = deltas;
    deps.command({ type: 'meters', complianceDelta, frictionDelta });
  };
}
