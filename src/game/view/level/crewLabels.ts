import type { HubNpcView } from '../actors/hubNpcView';
import type { ViewContext } from '../types';

/** Copy smoothed positions into plain HUD data without retaining scene nodes. */
export function crewLabels(view: HubNpcView, ctx: ViewContext) {
  const positions = view.slots.map(({ id }) => ({ id, x: 0, z: 0 }));
  const visible: typeof positions = [];
  return () => {
    visible.length = 0;
    for (const slot of view.slots) {
      if (!slot.root.visible) continue;
      const target = positions[visible.length];
      if (!target) continue;
      target.id = slot.id;
      target.x = slot.root.position.x;
      target.z = slot.root.position.z;
      visible.push(target);
    }
    ctx.hubCrew = visible;
  };
}
