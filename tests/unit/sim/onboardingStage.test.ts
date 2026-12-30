import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createPrologueState, getOnboardingStage } from '../../../src/sim/systems';
import { Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeSim(opts?: { scene?: 'hub' | 'tenement' | 'foundry'; depth?: number }) {
  const sim = createSim({ seed: 7, scene: opts?.scene ?? 'hub', depth: opts?.depth ?? 0 }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
});

describe('getOnboardingStage (src/sim/systems/onboardingStage.ts)', () => {
  test('returns Stage 0 only while inside Zone 0 Prologue and prologue is incomplete', () => {
    const sim = makeSim({ scene: 'tenement', depth: 0 });
    sim.level.zoneId = 'zone0_prologue';
    sim.prologue = createPrologueState();
    expect(getOnboardingStage(sim)).toBe(0);

    // Jumping out of Zone 0 (e.g. to a hub, Map 1, or higher sector) never stays stuck in Stage 0
    const jumpedToHub = makeSim({ scene: 'hub', depth: 0 });
    jumpedToHub.prologue = createPrologueState();
    expect(getOnboardingStage(jumpedToHub)).toBe(1);

    const jumpedToMap1 = makeSim({ scene: 'tenement', depth: 1 });
    jumpedToMap1.prologue = createPrologueState();
    expect(getOnboardingStage(jumpedToMap1)).toBe(1);

    const jumpedToSector2 = makeSim({ scene: 'foundry', depth: 1 });
    jumpedToSector2.prologue = createPrologueState();
    expect(getOnboardingStage(jumpedToSector2)).toBe(2);
  });

  test('returns Stage 1 on first Outpost-04 arrival before Zone 1 clear', () => {
    const sim = makeSim({ scene: 'hub', depth: 0 });
    sim.prologue = createPrologueState({ skipPrologue: true });
    expect(getOnboardingStage(sim)).toBe(1);
  });

  test('returns Stage 2 only after clearing Map 1 (not prematurely by level alone)', () => {
    const byClear = makeSim({ scene: 'hub', depth: 0 });
    byClear.prologue = createPrologueState({ skipPrologue: true });
    byClear.world.set(Run, (r) => ({ ...r, sectorsCleared: 1, level: 1 }));
    expect(getOnboardingStage(byClear)).toBe(2);

    const beforeMap1Clear = makeSim({ scene: 'hub', depth: 0 });
    beforeMap1Clear.prologue = createPrologueState({ skipPrologue: true });
    beforeMap1Clear.world.set(Run, (r) => ({ ...r, sectorsCleared: 0, level: 4 }));
    expect(getOnboardingStage(beforeMap1Clear)).toBe(1);
  });

  test('waits for all maps even after learning presets and levelling up', () => {
    const byClears = makeSim({ scene: 'hub', depth: 0 });
    byClears.world.set(Run, (r) => ({ ...r, sectorsCleared: 2, level: 2 }));
    expect(getOnboardingStage(byClears)).toBe(2);
    byClears.world.set(Run, (r) => ({ ...r, level: 22 }));
    expect(getOnboardingStage(byClears)).toBe(2);
    byClears.seenBeatIds = new Set(['teach_preset']);
    expect(getOnboardingStage(byClears)).toBe(2);

    const beforeMap2Clear = makeSim({ scene: 'hub', depth: 0 });
    beforeMap2Clear.world.set(Run, (r) => ({ ...r, sectorsCleared: 1, level: 6 }));
    expect(getOnboardingStage(beforeMap2Clear)).toBe(2);

    const byOutpost2 = makeSim({ scene: 'hub', depth: 1 });
    byOutpost2.world.set(Run, (r) => ({ ...r, sectorsCleared: 0, level: 1, depth: 1 }));
    expect(getOnboardingStage(byOutpost2)).toBe(2);
  });

  // Scenario: Test mode is at full systems
  test('returns Stage 3 whenever testMode is true (bypasses progressive hiding for ?test=1)', () => {
    const sim = makeSim({ scene: 'tenement', depth: 0 });
    sim.level.zoneId = 'zone0_prologue';
    sim.prologue = createPrologueState();
    expect(getOnboardingStage(sim)).toBe(0);
    expect(getOnboardingStage(sim, { testMode: true })).toBe(3);

    const hub = makeSim({ scene: 'hub', depth: 0 });
    expect(getOnboardingStage(hub)).toBe(1);
    expect(getOnboardingStage(hub, { testMode: true })).toBe(3);
  });
});
