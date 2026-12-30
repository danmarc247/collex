import { expect, it } from 'vitest';
import { drawnSteps } from '../../../src/game/game/drawnSteps';
import type { ViewContext } from '../../../src/game/view/types';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/world/events';

// Scenario: A sound for every foot that lands
it('the steps that are heard are the feet that landed, on their own floor; all other events stay', () => {
  const sim = createSim({ seed: 7 } as never);
  try {
    const view: Pick<ViewContext, 'footfalls'> = {};
    const heard = drawnSteps(sim, view);
    const { x, z } = sim.level.start;
    const counted: SimEvent = { type: 'step', x, z, surface: 0, wet: false, foot: 'l' };
    const other = { type: 'dodge', x, z, angle: 0 } as unknown as SimEvent;
    expect(heard([counted, other])).toEqual([other]);
    view.footfalls?.push({ foot: 'r', x, z });
    expect(heard([counted])).toEqual([
      expect.objectContaining({ type: 'step', foot: 'r', x, z, surface: expect.any(Number) }),
    ]);
    expect(view.footfalls).toHaveLength(0);
    expect(heard([])).toEqual([]);
  } finally {
    destroySim(sim);
  }
});
