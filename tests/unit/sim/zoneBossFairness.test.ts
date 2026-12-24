import { expect, test } from 'vitest';
import { ACT2_CAPSTONE_BOSS_SPEC } from '../../../src/sim/enemies/act2FoundryRoster';
import type { BossAttackInstance } from '../../../src/sim/enemies/bossChoreography';
import { LATE_BOSS_ZONE_IDS, LATE_ZONE_BOSS_PROFILES } from '../../../src/sim/enemies/lateZoneBosses';
import { SECTOR2_ZONE_BOSS_PROFILES, SECTOR2_ZONE_IDS } from '../../../src/sim/enemies/sector2Roster';
import {
  clearLiveBossState,
  getActiveLiveBossTelegraphs,
  registerLiveBoss,
  SECTOR1_ZONE_BOSS_IDS,
  SECTOR1_ZONE_BOSS_SPECS,
  stepLiveBossChoreography,
} from '../../../src/sim/systems/bossChoreography';
import { enemyFightLevel } from '../../../src/sim/systems/combat';
import { enemyStep, initializeLiveEnemies } from '../../../src/sim/systems/enemies';
import { ENEMY } from '../../../src/sim/tuning';
import { Clock, Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { hpOf, must, placePlayer, player, refSim, runState, spawn } from './helpers';

const zones = ([1, 2, 3] as const).flatMap((phase) =>
  [
    { zoneId: 'cobalt_leviathan', patterns: ACT2_CAPSTONE_BOSS_SPEC.phases[phase].attackSequence },
    ...SECTOR1_ZONE_BOSS_IDS.map((zoneId) => ({
      zoneId,
      patterns: SECTOR1_ZONE_BOSS_SPECS[zoneId].phasePatterns[phase],
    })),
    ...SECTOR2_ZONE_IDS.map((zoneId) => ({
      zoneId,
      patterns: SECTOR2_ZONE_BOSS_PROFILES[zoneId].phases[phase].foundrySignatures,
    })),
    ...LATE_BOSS_ZONE_IDS.map((zoneId) => ({
      zoneId,
      patterns: LATE_ZONE_BOSS_PROFILES[zoneId].phasePatterns[phase],
    })),
  ].map((zone) => ({ ...zone, phase })),
);

function insideMarker(mark: BossAttackInstance) {
  const seg = mark.segments[0];
  if (seg && (mark.pattern === 'piercing_lance' || mark.pattern === 'ground_fissure')) {
    return [(seg.startX + seg.endX) / 2, (seg.startZ + seg.endZ) / 2] as const;
  }
  const r = (mark.innerRadiusMeters + mark.rangeMeters) / 2;
  return [mark.originX + Math.sin(mark.angle) * r, mark.originZ + Math.cos(mark.angle) * r] as const;
}

// Run the live sequencer and damage application in isolation so unrelated adds,
// armour and passive healing cannot hide an excessive hit.
test.each(zones)(
  'Boss phase $phase: every $zoneId pattern respects its actual warning',
  ({ zoneId, patterns, phase }) => {
    const sim = refSim();
    const level = 30;
    sim.world.set(Run, { ...runState(sim), level });
    sim.p.stats.armor = 0;
    const boss = spawn(sim, 'understudy', 12, 12, { level, awake: true });
    initializeLiveEnemies(sim);
    // Boss scaling adds levels at spawn. Match the frozen fight level.
    sim.world.set(Run, { ...runState(sim), level: must(enemyFightLevel(sim, boss)) });
    must(sim.enemyExtra.get(boss)).summons = ENEMY.bossSummonAt.length;
    boss.set(Enemy, { ...must(boss.get(Enemy)), attackCooldown: 6000 });
    boss.set(Health, { hp: phase === 1 ? 100 : phase === 2 ? 50 : 10, max: 100 });
    clearLiveBossState(sim.world, boss);
    const state = registerLiveBoss(sim, boss, { zoneId });
    expect(state.zoneKnown).toBe(true);
    expect(state.phase).toBe(phase);
    const missing = new Set<string>(patterns);
    expect(missing.size).toBeGreaterThan(0);
    let firstMark: BossAttackInstance | undefined;
    let shown = 0;
    for (let tick = 1; tick <= 5000 && missing.size; tick++) {
      sim.events.length = 0;
      sim.world.set(Clock, { ...must(sim.world.get(Clock)), tick });
      boss.set(Position, { x: 12, z: 12 });
      placePlayer(sim, 12, 15);
      player(sim).set(Health, { hp: 100, max: 100 });
      stepLiveBossChoreography(sim);
      const mark = getActiveLiveBossTelegraphs(sim.world).find((m) => m.entity === (boss as number))?.attack;
      const windup = state.sequencer.status === 'windup';
      const impact = state.sequencer.status === 'active' && state.sequencer.statusTick === 0;
      if (windup) {
        firstMark ??= structuredClone(must(mark));
        expect(mark).toEqual(firstMark);
        shown++;
      }
      if (firstMark) placePlayer(sim, ...insideMarker(firstMark));
      enemyStep(sim);
      const loss = 100 - hpOf(player(sim));
      if (!impact) {
        expect(loss, `unexpected damage at tick ${tick}`).toBe(0);
        continue;
      }
      const attack = must(mark);
      expect(attack).toEqual(firstMark);
      expect(enemyFightLevel(sim, boss)).toBe(runState(sim).level);
      expect(shown).toBe(attack.windupTicks);
      expect(shown).toBeGreaterThanOrEqual(30);
      expect(loss).toBeGreaterThan(0);
      expect(loss).toBeLessThanOrEqual(shown >= 60 ? 90 : 60);
      missing.delete(state.activeAct2Pattern ?? attack.pattern);
      firstMark = undefined;
      shown = 0;
    }
    expect([...missing]).toEqual([]);
  },
);
