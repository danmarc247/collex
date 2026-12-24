import { expect, test } from 'vitest';
import { step } from '../../../../src/sim/step';
import { applyAilmentBuildup } from '../../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../../src/sim/systems/combat';
import { hazardCause } from '../../../../src/sim/systems/damageCause';
import { readDamageHistory, recordDamage } from '../../../../src/sim/systems/damageHistory';
import { getPassiveSkillsState } from '../../../../src/sim/systems/survivalPassives';
import { noActions } from '../../../../src/sim/world/actions';
import { Enemy, Health } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, killAll, summonBoss } from '../../fixtures/campaignRun';
import { makeSim, must, player, refSim, spawn } from '../../sim/helpers';
import { Recorder } from './record';
import { campaignTable } from './report';

test('a shielded hit keeps its hazard source and does not count as lost health', () => {
  const sim = refSim();
  const max = must(player(sim).get(Health)).max;
  const state = getPassiveSkillsState(sim);
  state.overShield = 50;
  const recorder = new Recorder(sim);
  recorder.afterStep();
  hurtPlayer(sim, 10, 0, 0, 0, null, { cause: hazardCause('vent') });
  const absorbed = 50 - state.overShield;
  expect(absorbed).toBeGreaterThan(0);
  // A recharge in this same step must not erase the hit.
  state.overShield = 50;
  recorder.afterStep();
  expect(recorder.record.absorbed).toBeCloseTo(absorbed / max);
  expect(recorder.record.lost).toEqual({ 'vent, hazard': absorbed / max });
  expect(recorder.record.biggest.share).toBe(0);
  expect(readDamageHistory(sim)).toEqual([]);
});

test('same-step hits merge for the recap but remain individual for the health limit', () => {
  const sim = refSim();
  const max = must(player(sim).get(Health)).max;
  const recorder = new Recorder(sim);
  recordDamage(sim, hazardCause('vent'), 0.3 * max, false);
  recordDamage(sim, hazardCause('vent'), 0.4 * max, false);
  recorder.afterStep();
  recorder.afterStep();
  expect(readDamageHistory(sim)).toHaveLength(1);
  expect(recorder.record.lost['vent, hazard']).toBeCloseTo(0.7);
  expect(recorder.record.biggest.share).toBeCloseTo(0.4);
});

test('losing after a floor boss cannot produce a zone boss time', () => {
  const sim = refSim();
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  sim.events.length = 0;
  const boss = spawn(sim, 'understudy', 1, 1, { awake: true });
  const recorder = new Recorder(sim);
  recorder.afterStep();
  for (let i = 0; i < 60; i++) recorder.afterStep();
  boss.destroy();
  recorder.afterStep();
  const table = campaignTable(
    {
      seed: 23,
      weapon: 'rifle',
      stopped: 'amber_dew could not be cleared',
      rows: [
        {
          zone: 'amber_dew',
          levelIn: 11,
          levelOut: 11,
          tries: [{ ...recorder.record, end: 'dead' }],
          arena: { skills: null, weaponOnly: null },
        },
      ],
    },
    'fixture',
  );
  expect(table).toContain('| dead | 0.0 | 0.0 | none | 1 |');
});

test('the summoned final-floor boss counts as a zone boss', () => {
  const sim = makeSim({ scene: 'hub', seed: 23, save: saveAt(0) });
  deployZone(sim, 'corroded_noir');
  for (let i = 0; i < 2; i++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  boss.set(Enemy, { awake: true });
  const recorder = new Recorder(sim);
  recorder.afterStep();
  expect(recorder.record.bosses).toMatchObject([{ zoneBoss: true, meeting: { zoneId: 'corroded_noir' } }]);
});

test('boss pressure separates damage to shields and health from other enemies and earlier rooms', () => {
  const sim = refSim();
  const recorder = new Recorder(sim);
  const max = must(player(sim).get(Health)).max;
  recordDamage(sim, hazardCause('vent'), 4, false);
  recorder.afterStep();
  spawn(sim, 'understudy', 1, 1, { awake: true });
  recorder.afterStep();
  recordDamage(sim, { kind: 'melee', source: { id: 'auditor', rank: 'boss' } }, 3, false, 7);
  recordDamage(sim, hazardCause('vent'), 2, false, 1);
  recorder.afterStep();
  const pressure = must(recorder.record.bosses[0]?.pressure);
  expect(pressure.hits).toBe(1);
  expect(pressure.hp).toBeCloseTo(3 / max);
  expect(pressure.shield).toBeCloseTo(7 / max);
  expect(pressure.otherHp).toBeCloseTo(2 / max);
  expect(pressure.otherShield).toBeCloseTo(1 / max);
});

test('overkill counts only remaining HP in the measurement, retaining full recap damage', () => {
  const sim = refSim();
  const h = must(player(sim).get(Health));
  player(sim).set(Health, { ...h, hp: 1 });
  const recorder = new Recorder(sim);
  hurtPlayer(sim, 1000, 0, 0, 0, null, { cause: hazardCause('vent') });
  recorder.afterStep();
  expect(readDamageHistory(sim)[0]?.amount).toBeGreaterThan(1);
  expect(recorder.record.biggest.share).toBeCloseTo(1 / h.max);
});

test('the capacitor can rescue a hit without losing the full incoming damage', () => {
  const sim = refSim();
  const h = must(player(sim).get(Health));
  getPassiveSkillsState(sim).unlocked.emergency_capacitor = true;
  const recorder = new Recorder(sim);
  hurtPlayer(sim, 1000, 0, 0, 0, null, { cause: hazardCause('vent') });
  recorder.afterStep();
  const hp = must(player(sim).get(Health)).hp;
  expect(hp).toBeGreaterThan(0);
  expect(recorder.record.biggest.share).toBeCloseTo((h.hp - hp) / h.max);
});

test('a lethal burn counts only the last point of health', () => {
  const sim = refSim();
  const h = must(player(sim).get(Health));
  const recorder = new Recorder(sim);
  player(sim).set(Health, { ...h, hp: 1 });
  applyAilmentBuildup(sim, 'burn', 100, 'volatile');
  for (let i = 0; i < 60 && !recorder.record.killedBy; i++) {
    step(sim, noActions());
    recorder.afterStep();
  }
  expect(recorder.record.killedBy).toContain('burn');
  expect(recorder.record.biggest.share).toBeCloseTo(1 / h.max, 6);
});
