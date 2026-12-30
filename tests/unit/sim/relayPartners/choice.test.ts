import { afterEach, describe, expect, test } from 'vitest';
import { toSave } from '../../../../src/sim/save';
import { resumeFloor } from '../../../../src/sim/systems/flow';
import {
  chosenPartner,
  PARTNER,
  PARTNER_CALL,
  PARTNER_IDS,
  partnerRank,
  partnerTraining,
} from '../../../../src/sim/systems/relayPartners';
import { finishedReplays } from '../../../../src/sim/systems/replayContracts';
import { saveAt } from '../../fixtures/campaignRoute';
import { choose, cleared, closeAll, deploy, finish, reopen, start, travelHome } from './stage';

afterEach(closeAll);
const ZONE = 'splintered_web';
const FLOORS = 3;

describe('the choice', () => {
  // Scenario: Choosing an operator at the gate
  test('takes one of three operators with one kind of call each, replaces it and ends it', () => {
    expect(new Set(Object.values(PARTNER_CALL)).size).toBe(PARTNER_IDS.length);
    const sim = cleared();
    expect(chosenPartner(sim)).toBeNull();
    for (const operator of PARTNER_IDS) {
      choose(sim, operator);
      expect(chosenPartner(sim)).toEqual({ operator, zoneId: null });
    }
    choose(sim, null);
    expect(chosenPartner(sim)).toBeNull();
    // biome-ignore lint/suspicious/noExplicitAny: a command from outside may carry anything
    choose(sim, 'foreman' as any);
    expect(chosenPartner(sim)).toBeNull();
  });

  // Scenario: No partner outside scaled replays
  test('is refused before all 15 first clears and inside a zone', () => {
    const early = start(saveAt(4, { cleared: 2, level: 26 }));
    choose(early, 'pell');
    expect(chosenPartner(early)).toBeNull();
    const sim = cleared();
    deploy(sim, ZONE);
    choose(sim, 'pell');
    expect(chosenPartner(sim)).toBeNull();
  });
});

describe('training', () => {
  // Scenario: Training an operator
  test('one finished replay raises the operator by one and ends the partnership', () => {
    const sim = cleared();
    choose(sim, 'solis');
    deploy(sim, ZONE);
    expect(chosenPartner(sim)).toEqual({ operator: 'solis', zoneId: ZONE });
    finish(sim, FLOORS);
    expect(finishedReplays(sim)).toBe(1);
    expect(PARTNER_IDS.map((id) => partnerTraining(sim, id))).toEqual([0, 1, 0]);
    expect(chosenPartner(sim)).toBeNull();
    travelHome(sim);
    deploy(sim, ZONE);
    finish(sim, FLOORS);
    expect(finishedReplays(sim)).toBe(2);
    expect(partnerTraining(sim, 'solis')).toBe(1);
  });

  test('a replay of another zone neither trains nor uses up the partner of an open run', () => {
    const sim = cleared();
    choose(sim, 'kroll');
    deploy(sim, ZONE);
    travelHome(sim);
    deploy(sim, 'synaptic_cortex');
    expect(chosenPartner(sim)).toEqual({ operator: 'kroll', zoneId: ZONE });
    expect(partnerTraining(sim, 'kroll')).toBe(0);
  });

  test('has a highest rank', () => {
    const sim = reopen(cleared(), (save) => {
      save.relayPartners = { training: { pell: 50 } };
    });
    expect(partnerTraining(sim, 'pell')).toBe(50);
    expect(partnerRank(sim, 'pell')).toBe(PARTNER.maxRank);
  });
});

describe('the save', () => {
  test('a character without a partner has no new field, and an old save loads', () => {
    const sim = cleared();
    expect(toSave(sim)).not.toHaveProperty('relayPartners');
    choose(sim, 'pell');
    choose(sim, null);
    expect(toSave(sim)).not.toHaveProperty('relayPartners');
    expect(chosenPartner(reopen(sim))).toBeNull();
  });

  // Scenario: Closing the game during a run with a partner
  test('the partner of a run is still there after closing the game on a lower floor', () => {
    const sim = reopen(cleared(), (save) => {
      save.relayPartners = { training: { solis: 2, pell: 1 } };
    });
    choose(sim, 'solis');
    deploy(sim, ZONE);
    const again = reopen(sim);
    expect(resumeFloor(again)).toBe(true);
    expect(again.level.zoneId).toBe(ZONE);
    expect(chosenPartner(again)).toEqual({ operator: 'solis', zoneId: ZONE });
    expect(PARTNER_IDS.map((id) => partnerTraining(again, id))).toEqual([0, 2, 1]);
    finish(again, FLOORS);
    expect(partnerTraining(again, 'solis')).toBe(3);
  });

  test.each([
    ['all of it', 'noise', [0, 0, 0], null],
    [
      'one count',
      { training: { kroll: -3, pell: 4 }, partner: { operator: 'pell', zoneId: ZONE } },
      [0, 0, 4],
      ZONE,
    ],
    [
      'the operator',
      { training: { kroll: 2 }, partner: { operator: 'foreman', zoneId: ZONE } },
      [2, 0, 0],
      null,
    ],
    ['the zone', { training: {}, partner: { operator: 'pell', zoneId: '__proto__' } }, [0, 0, 0], 'waits'],
    ['the counts', { training: 7, partner: { operator: 'pell', zoneId: ZONE } }, [0, 0, 0], ZONE],
  ])('damage to %s falls back and leaves the rest of the character', (_, damaged, trained, zone) => {
    const sim = reopen(cleared(), (save) => {
      save.relayPartners = damaged;
    });
    expect(PARTNER_IDS.map((id) => partnerTraining(sim, id))).toEqual(trained);
    expect(chosenPartner(sim)).toEqual(
      zone === null ? null : { operator: 'pell', zoneId: zone === 'waits' ? null : zone },
    );
    deploy(sim, ZONE);
  });
});
