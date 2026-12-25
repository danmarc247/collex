import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createPrologueState, getOnboardingStage } from '../../../src/sim/systems';
import { Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeSim(opts?: { scene?: 'hub' | 'tenement'; depth?: number }) {
  const sim = createSim({ seed: 7, scene: opts?.scene ?? 'hub', depth: opts?.depth ?? 0 }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
});

describe('getOnboardingStage (src/sim/systems/onboardingStage.ts)', () => {
  test('returns Stage 0 while prologue is active and incomplete', () => {
    const sim = makeSim({ scene: 'hub', depth: 0 });
    sim.prologue = createPrologueState();
    expect(getOnboardingStage(sim)).toBe(0);
  });

  test('returns Stage 1 on first Outpost-04 arrival before Zone 1 clear', () => {
    const sim = makeSim({ scene: 'hub', depth: 0 });
    sim.prologue = createPrologueState({ skipPrologue: true });
    expect(getOnboardingStage(sim)).toBe(1);
  });

  test('returns Stage 2 after clearing 1 sector or reaching level 3', () => {
    const byClear = makeSim({ scene: 'hub', depth: 0 });
    byClear.prologue = createPrologueState({ skipPrologue: true });
    byClear.world.set(Run, (r) => ({ ...r, sectorsCleared: 1, level: 1 }));
    expect(getOnboardingStage(byClear)).toBe(2);

    const byLevel = makeSim({ scene: 'hub', depth: 0 });
    byLevel.prologue = createPrologueState({ skipPrologue: true });
    byLevel.world.set(Run, (r) => ({ ...r, sectorsCleared: 0, level: 3 }));
    expect(getOnboardingStage(byLevel)).toBe(2);
  });

  test('returns Stage 3 at 2+ sectors cleared, level 5+, or Outpost II+ hub', () => {
    const byClears = makeSim({ scene: 'hub', depth: 0 });
    byClears.world.set(Run, (r) => ({ ...r, sectorsCleared: 2, level: 2 }));
    expect(getOnboardingStage(byClears)).toBe(3);

    const byLevel = makeSim({ scene: 'hub', depth: 0 });
    byLevel.world.set(Run, (r) => ({ ...r, sectorsCleared: 0, level: 5 }));
    expect(getOnboardingStage(byLevel)).toBe(3);

    const byOutpost2 = makeSim({ scene: 'hub', depth: 1 });
    byOutpost2.world.set(Run, (r) => ({ ...r, sectorsCleared: 0, level: 1, depth: 1 }));
    expect(getOnboardingStage(byOutpost2)).toBe(3);
  });

  test('returns Stage 3 whenever testMode is true (bypasses progressive hiding for ?test=1)', () => {
    const sim = makeSim({ scene: 'hub', depth: 0 });
    sim.prologue = createPrologueState();
    expect(getOnboardingStage(sim)).toBe(0);
    expect(getOnboardingStage(sim, { testMode: true })).toBe(3);

    const hub = makeSim({ scene: 'hub', depth: 0 });
    expect(getOnboardingStage(hub)).toBe(1);
    expect(getOnboardingStage(hub, { testMode: true })).toBe(3);
  });
});
