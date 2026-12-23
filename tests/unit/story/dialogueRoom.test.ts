import { expect, test } from 'vitest';
import { castIndex, rehearse } from '../../../src/game/story/rehearsal';
import { json } from './helpers';

test('room includes every credited NPC with aliases merged and plays branching dialogue', () => {
  const cast = castIndex(json);
  expect(cast.size).toBeGreaterThan(20);
  expect(cast.get('merchant')).toContain('hub2_pell_arrival');
  expect(cast.get('anselm')).toContain('take_41');
  expect(cast.get('crate_courier')).toContain('crew_crate_courier');
  const ink = rehearse(json, 'hub2_pell_arrival', 1, 'fresh');
  while (ink.canContinue) ink.Continue();
  expect(ink.currentChoices).toHaveLength(3);
  ink.ChooseChoiceIndex(0);
  expect(ink.Continue()).toMatch(/coolant/i);
  expect(rehearse(json, 'greet_foundry_merchant', 1, 'renewal').variablesState.$('ending')).toBe('renewal');
});

test('all 29 people have a playable personal exchange, including the crew and supporting cast', () => {
  const cast = castIndex(json);
  expect(cast.size).toBe(29);
  for (const [id, knots] of cast) {
    const key = knots.find((k) => /^(interview_|crew_|hub[2-5]?_|ch0[12])/.test(k));
    expect(key, id).toBeDefined();
    if (!key) continue;
    const ink = rehearse(json, key, 0, 'fresh');
    while (ink.canContinue) ink.Continue();
    expect(ink.currentChoices.length, id).toBeGreaterThan(0);
  }
});
