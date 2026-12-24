import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSaveWithDefaults, toSave } from '../../../src/sim/save';

const base = (): ExtendedSaveData => {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  try {
    return toSave(sim);
  } finally {
    destroySim(sim);
  }
};

test('A save read with defaults keeps its Zone run: paid enemies, opened containers and the resume point', () => {
  const zoneRuns = { corroded_noir: { seed: 91, finished: 2, opened: { '1': [5] } } };
  const stored = {
    ...base(),
    paidEnemies: { corroded_noir: { '1': [3, 4] } },
    zoneRuns,
    resume: { zoneId: 'corroded_noir', floor: 2 },
  };
  const resolved = parseSaveWithDefaults(JSON.parse(JSON.stringify(stored)));
  expect(resolved).toMatchObject({ paidEnemies: stored.paidEnemies, zoneRuns, resume: stored.resume });
});

test('a save without a Zone run gets none', () => {
  const resolved = parseSaveWithDefaults(base());
  for (const key of ['paidEnemies', 'zoneRuns', 'resume']) expect(resolved).not.toHaveProperty(key);
});
