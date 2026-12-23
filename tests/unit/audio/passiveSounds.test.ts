import { expect, test } from 'vitest';
import { PASSIVE_EVENT_SOUNDS, PASSIVE_SOUNDS } from '../../../src/engine/audio/passiveSounds';
import { EVENT_SOUNDS, SOUNDS } from '../../../src/engine/audio/sounds';
import { eventKeys } from '../../../src/engine/audio/sounds/routing';
import { applySurvivalIncomingDamage } from '../../../src/sim/systems/survivalPassives';
import { createPassiveSkillsState } from '../../../src/sim/systems/survivalPassives/state';

const heard = (events: Parameters<typeof eventKeys>[0][]) =>
  events.flatMap((e) => eventKeys(e).map((k) => EVENT_SOUNDS[k])).filter(Boolean);

test('a deflected projectile and a survived killing hit each have their own sound', () => {
  const evade = createPassiveSkillsState({ evade_phase: true });
  evade.evadePhaseSteps = 90;
  evade.evadeDeflectReady = true;
  const deflected = applySurvivalIncomingDamage(evade, {
    rawDamage: 20,
    hp: 100,
    maxHp: 100,
    baseArmor: 0,
    isProjectile: true,
  });
  expect(heard(deflected.events)).toEqual(['passive_deflect']);

  const saved = applySurvivalIncomingDamage(createPassiveSkillsState({ emergency_capacitor: true }), {
    rawDamage: 500,
    hp: 40,
    maxHp: 100,
    baseArmor: 0,
  });
  expect(heard(saved.events)).toEqual(['passive_last_stand']);
});

test('a passive that acts on every hit stays silent', () => {
  const hit = applySurvivalIncomingDamage(createPassiveSkillsState({ reactive_carapace: true }), {
    rawDamage: 10,
    hp: 100,
    maxHp: 100,
    baseArmor: 0,
  });
  expect(hit.events.map((e) => e.passiveId)).toEqual(['reactive_carapace']);
  expect(heard(hit.events)).toEqual([]);
});

test('every passive sound is registered', () => {
  for (const id of Object.values(PASSIVE_EVENT_SOUNDS)) expect(SOUNDS[id]).toBe(PASSIVE_SOUNDS[id]);
});
