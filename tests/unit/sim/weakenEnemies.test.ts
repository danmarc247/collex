import { describe, expect, test } from 'vitest';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { actions, makeSim, must, playerPos, refSim, run, runState } from './helpers';

const WEAKEN = { type: 'weaken_enemies' } as const;

describe('Debug command weaken_enemies', () => {
  test('leaves every living enemy at 1 health and kills none', () => {
    const sim = refSim();
    run(sim, actions({ commands: [{ type: 'spawn_enemy', kind: 'standin', count: 3 }] }), 1);
    const before = [...sim.world.query(Enemy)].length;
    run(sim, actions({ commands: [WEAKEN] }), 1);
    const left = [...sim.world.query(Enemy)];
    expect(left).toHaveLength(before);
    for (const e of left) expect(must(e.get(Health)).hp).toBeLessThanOrEqual(1);
  });

  test('ends the fight with the Pale Sovereign by actions alone, as a browser test plays it', () => {
    const sim = makeSim({ scene: 'reference' });
    enterFinale(sim, { freeRoam: true, chapterTold: true, sovereignRisen: true });
    run(sim, actions({ commands: [{ type: 'god_mode', on: true }] }), 1);
    const finale = () => must(finaleRuntime(sim)).finale;
    expect(finale().phase).toBe('sovereign');
    run(sim, actions({ commands: [WEAKEN] }), 1);
    for (let i = 0; i < 1800 && !finale().defeated; i++) {
      const boss = must(finaleRuntime(sim)).boss;
      const at = boss && sim.world.has(boss) ? must(boss.get(Position)) : playerPos(sim);
      const me = playerPos(sim);
      const d = Math.hypot(at.x - me.x, at.z - me.z) || 1;
      run(
        sim,
        actions({
          moveX: d > 1.5 ? (at.x - me.x) / d : 0,
          moveZ: d > 1.5 ? (at.z - me.z) / d : 0,
          aimX: at.x,
          aimZ: at.z,
          attack: true,
        }),
        1,
      );
    }
    expect(finale().defeated).toBe(true);
    expect(runState(sim).exitOpen).toBe(true);
  });
});
