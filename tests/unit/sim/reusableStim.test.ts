import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { Health, Inventory } from '../../../src/sim/world/traits';
import { actions, must, refSim } from './helpers';

// Scenario: Injured with an empty bag
// Scenario: Full health without poison
test('an empty bag supplies a dose every 900 playing steps, and a refused dose costs nothing', () => {
  const sim = refSim();
  const player = must(sim.player);
  const inv = must(sim.world.get(Inventory));
  inv.stims = 0;
  const use = () => {
    step(sim, actions({ commands: [{ type: 'useStim' }] }));
    return sim.events.some((e) => e.type === 'stim');
  };
  expect(use()).toBe(false);
  const hurt = () => player.set(Health, { hp: 10, max: 100 });
  hurt();
  expect(use()).toBe(true);
  for (let i = 1; i < 899; i++) step(sim, actions());
  hurt();
  expect(use()).toBe(false);
  expect(use()).toBe(true);
  expect(inv.stims).toBe(0);
});

// Scenario: Slow recovery tick
test('one percent recovery every five seconds, capped at full', () => {
  const sim = refSim();
  const player = must(sim.player);
  player.set(Health, { hp: 196, max: 200 });
  const hp = () => must(player.get(Health)).hp;
  for (let i = 0; i < 299; i++) step(sim, actions());
  expect(hp()).toBe(196);
  step(sim, actions());
  expect(hp()).toBe(198);
  player.set(Health, { hp: 199, max: 200 });
  for (let i = 0; i < 300; i++) step(sim, actions());
  expect(hp()).toBe(200);
});

// Scenario: Stronger dose
test('chest efficiency strengthens both doses without spending a second affix', async () => {
  const { AFFIX_BY_ID } = await import('../../../src/sim/items/affixes');
  const { createPassiveSkillsState, survivalPassiveStep } = await import(
    '../../../src/sim/systems/survivalPassives'
  );
  const affix = must(AFFIX_BY_ID.get('stim_efficiency'));
  expect(affix.kinds).toEqual(['chest']);
  expect(affix.group).toBe('plain');
  const sim = refSim();
  const player = must(sim.player);
  player.set(Health, { hp: 10, max: 100 });
  sim.p.stats = { ...sim.p.stats, [affix.stat]: affix.max };
  step(sim, actions({ commands: [{ type: 'useStim' }] }));
  for (let i = 0; i < 60; i++) step(sim, actions());
  expect(must(player.get(Health)).hp).toBeCloseTo(64);
  const state = createPassiveSkillsState({ auto_stim_injector: true });
  expect(
    survivalPassiveStep(state, { hp: 10, maxHp: 100, stims: 1, stimHealPct: affix.max }).stimTotalHeal,
  ).toBeCloseTo(54);
});
