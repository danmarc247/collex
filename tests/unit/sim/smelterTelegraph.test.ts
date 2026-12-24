import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import { ACT2_ENEMY_ROSTER } from '../../../src/sim/enemies/act2FoundryRoster';
import { setEnemyLiveState } from '../../../src/sim/systems/combat';
import { Position, Projectile, Velocity } from '../../../src/sim/world/traits';
import { actions, hpOf, must, ofType, placePlayer, player, refSim, run, spawn } from './helpers';

const SMELTER = ACT2_ENEMY_ROSTER.foundry_smelter;
/** Half the width of a drawn line (TELEGRAPH.lineWidth in the view) plus the player's body. */
const CLEAR_OF_LANE = 0.55 + 0.45;

/** A smelter at (6, 10) facing a player `distance` metres in front of it. */
function duel(distance: number) {
  const sim = refSim();
  placePlayer(sim, 6 + distance, 10);
  const e: Entity = spawn(sim, 'heretic', 6, 10, { awake: true });
  setEnemyLiveState(sim.world, e, {
    spawnLevel: 1,
    frozenAtSpawn: true,
    role: 'swarm',
    category: 'common',
    affixes: [],
    strippedByAntiClump: false,
    affixHpMult: 1,
    affixDamageMult: 1,
    affixSpeedMult: 1,
    affixArmorBonus: 0,
    baseHpMult: 1,
    archetypeId: 'foundry_smelter',
  });
  const log = run(sim, actions(), 1);
  for (let i = 0; i < 240 && ofType(log, 'telegraph').length === 0; i++) log.push(...run(sim, actions(), 1));
  const lanes = ofType(log, 'telegraph').map((l) => l.ev);
  return { sim, e, lanes };
}

describe('Foundry Smelter telegraph', () => {
  test('draws one line per bolt and ends in the step the bolts leave, along the same lines', () => {
    const { sim, lanes } = duel(8);
    expect(lanes).toHaveLength(3);
    for (const lane of lanes) {
      expect(lane.arc).toBe(0);
      expect(lane.steps).toBe(SMELTER.telegraphSteps);
    }
    let steps = 0;
    const bolts = () =>
      [...sim.world.query(Projectile, Velocity)].filter((p) => !must(p.get(Projectile)).fromPlayer);
    while (bolts().length === 0 && steps < 120) {
      run(sim, actions(), 1);
      steps++;
    }
    expect(Math.abs(steps - SMELTER.telegraphSteps)).toBeLessThanOrEqual(1);
    const angles = bolts().map((p) => {
      const v = must(p.get(Velocity));
      return Math.atan2(v.x, v.z);
    });
    const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
    const drawn = sorted(lanes.map((l) => l.angle));
    sorted(angles).forEach((a, i) => {
      expect(a).toBeCloseTo(drawn[i] as number, 6);
    });
  });

  test('a player who steps between the lines is not hit, one who stays on a line is', () => {
    for (const between of [true, false]) {
      const { sim, lanes } = duel(8);
      const from = must(lanes[0]);
      const sorted = lanes.map((l) => l.angle).sort((a, b) => a - b);
      const [a, b] = [must(sorted[1]), must(sorted[2])];
      const reach = 10;
      const angle = between ? (a + b) / 2 : a;
      expect(Math.sin((b - a) / 2) * reach).toBeGreaterThan(CLEAR_OF_LANE);
      const before = hpOf(player(sim));
      const spot = { x: from.x + Math.sin(angle) * reach, z: from.z + Math.cos(angle) * reach };
      for (let i = 0; i < 100; i++) {
        placePlayer(sim, spot.x, spot.z);
        run(sim, actions(), 1);
      }
      if (between) expect(hpOf(player(sim))).toBe(before);
      else expect(hpOf(player(sim))).toBeLessThan(before);
      expect(must(player(sim).get(Position)).x).toBeCloseTo(spot.x, 0);
    }
  });
});
