import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../../src/sim/create';
import { observeWorld } from '../../../../src/sim/observations';
import { step } from '../../../../src/sim/step';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import { readDamageHistory } from '../../../../src/sim/systems/damageHistory';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { readLateZoneHazards } from '../../../../src/sim/systems/lateZoneHazards';
import { type ContractId, POWER_CUT, readPowerCuts } from '../../../../src/sim/systems/replayContracts';
import { getPassiveSkillsState } from '../../../../src/sim/systems/survivalPassives';
import { noActions } from '../../../../src/sim/world/actions';
import { walkable } from '../../../../src/sim/world/nav';
import { Health, Position } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, killAll } from '../../fixtures/campaignRun';
import { setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function start(zoneId: string, contracts: ContractId[]): SimInternal {
  const save = saveAt(4, { cleared: 3, level: 27 });
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  return sim;
}
const hpOf = (sim: SimInternal) => sim.player?.get(Health)?.hp ?? 0;

test.each(CAMPAIGN_ZONES.map((z) => z.id))(
  'Blackout in %s: circles on open floor, clear of each other',
  (zone) => {
    const sim = start(zone, ['blackout']);
    const cuts = readPowerCuts(sim)?.hazards ?? [];
    expect(cuts.length).toBeGreaterThanOrEqual(4);
    expect(observeWorld(sim).effects.contract?.hazards).toHaveLength(cuts.length);
    const own = readLateZoneHazards(sim);
    for (const [i, h] of cuts.entries()) {
      expect(walkable(sim.nav, h.x, h.z)).toBe(true);
      for (const p of [sim.level.start, sim.level.exit, ...sim.level.stations])
        expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(POWER_CUT.radius + 4.9);
      for (const o of cuts.slice(i + 1))
        expect(Math.hypot(o.x - h.x, o.z - h.z)).toBeGreaterThan(2 * POWER_CUT.radius);
      for (const o of own?.hazards ?? [])
        expect(Math.hypot(o.x - h.x, o.z - h.z)).toBeGreaterThan(POWER_CUT.radius + (own?.spec.radius ?? 0));
    }
  },
);

describe('one circle', () => {
  test('warns for more than a second, is heard, and can be left on foot from its middle', () => {
    const sim = start('white_void', ['blackout']);
    killAll(sim);
    const cut = readPowerCuts(sim)?.hazards[0];
    if (!cut) throw new Error('no circle');
    sim.player?.set(Position, { x: cut.x, z: cut.z });
    const heard: string[] = [];
    for (let i = 0; i < 400 && cut.phase !== 'warning'; i++) {
      step(sim, noActions());
      sim.player?.set(Position, { x: cut.x, z: cut.z });
      for (const e of sim.events) if (e.type === 'hazard' && e.x === cut.x) heard.push(e.kind);
    }
    expect(heard).toEqual(['power_warning']);
    expect(POWER_CUT.warnSteps).toBeGreaterThanOrEqual(60);
    const full = hpOf(sim);
    // Away from the middle in the first direction that stays open.
    const open = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => {
      const a = (k * Math.PI) / 4;
      return [1, 2, 3, 4, 5].every((d) =>
        walkable(sim.nav, cut.x + Math.cos(a) * d, cut.z + Math.sin(a) * d),
      );
    });
    const a = ((open ?? 0) * Math.PI) / 4;
    for (let i = 0; i <= POWER_CUT.warnSteps; i++)
      step(sim, { ...noActions(), moveX: Math.cos(a), moveZ: Math.sin(a) });
    expect(cut.cycle).toBe(1);
    expect(hpOf(sim)).toBeGreaterThanOrEqual(full);
  });

  test('takes a bounded share of health from somebody who stays, and names itself', () => {
    const sim = start('corroded_noir', ['blackout']);
    killAll(sim);
    const cut = readPowerCuts(sim)?.hazards[0];
    if (!cut) throw new Error('no circle');
    const max = sim.player?.get(Health)?.max ?? 0;
    // The over-shield of standing beside cover would take every surge; without it a surge takes its share.
    const passives = getPassiveSkillsState(sim);
    let hits = 0;
    let lost = 0;
    let last = hpOf(sim);
    for (let i = 0; i < 1500; i++) {
      sim.player?.set(Position, { x: cut.x, z: cut.z });
      passives.overShield = 0;
      step(sim, noActions());
      hits += sim.events.filter((e) => e.type === 'hit' && e.player).length;
      expect(last - hpOf(sim)).toBeLessThanOrEqual(max * (POWER_CUT.damageShare + 0.02));
      lost += Math.max(0, last - hpOf(sim));
      last = hpOf(sim);
    }
    expect(cut.cycle).toBeGreaterThanOrEqual(4);
    expect(hits).toBeGreaterThanOrEqual(cut.cycle);
    expect(lost).toBeGreaterThan(0);
    expect(readDamageHistory(sim).map((d) => d.source.id)).toContain('power_cut');
  });

  test('an ordinary replay has none', () => {
    const sim = start('corroded_noir', []);
    expect(readPowerCuts(sim)).toBeUndefined();
    expect(observeWorld(sim).effects.contract).toBeNull();
  });
});
