import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { wetStep } from '../../../src/game/view/fx/wetStep';
import { createSim, destroySim } from '../../../src/sim/create';
import { floorAt, type SimInternal } from '../../../src/sim/systems';

// Scenario: A splash under the drawn foot
it('a foot splashes on its own spot when that floor is wet, and nowhere else', () => {
  const sim = createSim({ seed: 7 } as never);
  try {
    const burst = vi.fn();
    const { x, z } = sim.level.start;
    let wet = 0;
    let dry = 0;
    for (let i = -24; i <= 24; i++)
      for (let j = -24; j <= 24; j++) {
        const [fx, fz] = [x + i * 0.5, z + j * 0.5];
        burst.mockClear();
        const splashed = wetStep({ burst }, sim, fx, fz, 1);
        expect(splashed).toBe(floorAt(sim as SimInternal, fx, fz).wet);
        if (splashed) {
          wet++;
          expect(burst).toHaveBeenCalledExactlyOnceWith('splash', fx, 0.04, fz, 0, -1, 0.5);
        } else {
          dry++;
          expect(burst).not.toHaveBeenCalled();
        }
      }
    expect(wet).toBeGreaterThan(0);
    expect(dry).toBeGreaterThan(0);
  } finally {
    destroySim(sim);
  }
});

// Scenario: A splash under the drawn foot
it('the counted steps of the rules no longer splash: one splash for each foot', () => {
  const fx = readFileSync('src/game/view/fx/index.ts', 'utf8');
  expect(fx).not.toMatch(/case 'step'/);
});
