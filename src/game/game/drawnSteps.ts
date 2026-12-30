/**
 * Footsteps on the feet one sees. The simulation counts steps by the way walked and knows no feet; for the ear its steps
 * are replaced by the feet of the drawn figure, each on the floor where it comes down. The rules keep theirs.
 */
import { floorAt, type SimInternal } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { Footfall, ViewContext } from '../view/types';

/** The events of a frame as they are heard. Empties the feet of `view`. */
export function drawnSteps(
  sim: Sim,
  view: Pick<ViewContext, 'footfalls'>,
): (events: readonly SimEvent[]) => readonly SimEvent[] {
  const fell: Footfall[] = [];
  view.footfalls = fell;
  const heard: SimEvent[] = [];
  return (events) => {
    heard.length = 0;
    for (const e of events) if (e.type !== 'step') heard.push(e);
    for (const f of fell) heard.push({ type: 'step', ...f, ...floorAt(sim as SimInternal, f.x, f.z) });
    fell.length = 0;
    return heard;
  };
}
