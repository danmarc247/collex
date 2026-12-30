import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../../src/sim/create';
import { lineOfSight, type Spawn } from '../../../../src/sim/level';
import { CAMPAIGN_FLOOR_ENEMIES } from '../../../../src/sim/level/placementTuning';
import { step } from '../../../../src/sim/step';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { noActions } from '../../../../src/sim/world/actions';
import { walkable } from '../../../../src/sim/world/nav';
import { Enemy, Position, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, descentOf, enemiesOf, killAll } from '../../fixtures/campaignRun';
import { type ContractId, setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function replay(zoneId: string, contracts: ContractId[], seed = 7): SimInternal {
  const save = saveAt(4, { cleared: 3, level: 27 });
  save.seed = seed;
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  return sim;
}
/** Runs `see` on every floor of the run. */
function everyFloor(sim: SimInternal, see: (spawns: readonly Spawn[]) => void): void {
  for (;;) {
    see(sim.level.spawns);
    const d = descentOf(sim);
    if (!d || d.currentFloor >= d.totalFloors) return;
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
}
const packs = (spawns: readonly Spawn[]) => new Set(spawns.map((s) => s.pack)).size;
const [low, high] = CAMPAIGN_FLOOR_ENEMIES;

describe.each(CAMPAIGN_ZONES.map((z) => z.id))('%s', (zone) => {
  // Scenario: Same crowd
  test('Overpopulation: the same enemies in packs at least 30 % bigger, all on reachable floor', () => {
    const plain: (readonly Spawn[])[] = [];
    everyFloor(replay(zone, []), (s) => plain.push(s));
    const sim = replay(zone, ['overpopulation']);
    let floor = 0;
    everyFloor(sim, (dense) => {
      const old = plain[floor++] ?? [];
      const who = (s: Spawn) => [s.kind, s.species, s.elite, s.support];
      expect(dense.map(who)).toEqual(old.map(who));
      expect(dense.length).toBeGreaterThanOrEqual(low);
      expect(dense.length).toBeLessThanOrEqual(high);
      expect(dense.length / packs(dense)).toBeGreaterThan((old.length / packs(old)) * 1.2999);
      for (const s of dense) expect(walkable(sim.nav, s.x, s.z), `${zone} ${s.x} ${s.z}`).toBe(true);
      const { start } = sim.level;
      dense.forEach((s, i) => {
        if (s.pack === old[i]?.pack) return;
        const d = Math.hypot(s.x - start.x, s.z - start.z);
        expect(d > 20 || (d >= 12 && !lineOfSight(sim.level, s, start))).toBe(true);
      });
    });
  });
});

describe('Hierarchy', () => {
  // Scenario: Hierarchy pays the same
  test.each(['corroded_noir', 'amber_dew', 'white_void'])(
    '%s: a tenth of the ordinary enemies are elites, and the floor pays the same XP and scrip share',
    (zone) => {
      const plain = replay(zone, []);
      const old = [...plain.level.spawns];
      const xpOf = (sim: SimInternal) => {
        killAll(sim);
        const r = sim.world.get(Run);
        return { level: r?.level, xp: r?.xp };
      };
      const sim = replay(zone, ['hierarchy']);
      const elites = (list: readonly Spawn[]) => list.filter((s) => s.elite).length;
      const ordinary = old.length - elites(old);
      expect(sim.level.spawns).toHaveLength(old.length);
      const more = elites(sim.level.spawns) - elites(old);
      expect(more / ordinary).toBeGreaterThan(0.07);
      expect(more / ordinary).toBeLessThan(0.12);
      expect(enemiesOf(sim).filter((e) => e.get(Enemy)?.elite)).toHaveLength(elites(sim.level.spawns));
      for (const [i, s] of sim.level.spawns.entries()) expect(s.pack).toBe(old[i]?.pack);
      expect(enemiesOf(sim).every((e) => e.has(Position))).toBe(true);
      const a = xpOf(plain);
      const b = xpOf(sim);
      expect(b.level).toBe(a.level);
      expect(b.xp).toBeCloseTo(a.xp ?? 0, 0);
    },
  );
});
