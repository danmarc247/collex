import { expect, test } from 'vitest';
import { saveAt } from '../../fixtures/campaignRoute';
import { makeSim, must, spawn } from '../../sim/helpers';
import { arenaSeconds, arenaTiming, meetBoss } from './bossGear';

test('arena pacing separates first damage and the two phase transitions from the total', () => {
  const save = saveAt(0, { level: 7, cleared: 2, loadout: { tier: 2, weapon: 'rifle' } });
  const sim = makeSim({ scene: 'hub', seed: 11, save });
  const boss = spawn(sim, 'understudy', 12, 9);
  const meeting = { ...meetBoss(sim, boss), zoneId: 'cyanotype_vault', bossHealth: 12000, bossLevel: 12 };
  const original = structuredClone(meeting);
  const time = must(arenaTiming(meeting, 11, 'rifle', true));
  expect(time.firstHitStep).toBeGreaterThan(0);
  expect(time.firstDamageStep).toBe(time.firstHitStep);
  expect(time.firstDamageStep).toBeLessThan(time.steps);
  // Each 48-step window may spend its first tick inside the step that triggered it.
  expect(time.immuneSteps).toBeGreaterThanOrEqual(94);
  expect(time.immuneSteps).toBeLessThanOrEqual(96);
  expect(arenaSeconds(meeting, 11, 'rifle', true)).toBe(time.steps / 60);
  expect(meeting).toEqual(original);
});
