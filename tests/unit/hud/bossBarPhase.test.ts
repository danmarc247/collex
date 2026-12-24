/** The boss bar changes phase in the same step as the fight (Collex-pmbq); `zoneTensionLive` covers the music. */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { createHudSync } from '../../../src/game/hudSync';
import type { SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { getBossPhase, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { Health } from '../../../src/sim/world/traits';
import { actions, hpOf, invulnerable, must, playerPos, refSim, run, spawn } from '../sim/helpers';

function shownPhases(sim: SimInternal, boss: Entity) {
  const sync = createHudSync(new THREE.Vector3());
  const bar = sync.build(sim, [], createCameraRig(1), playerPos(sim), { w: 1280, h: 720 }, 1 / 60).boss;
  return {
    fight: getBossPhase(sim.world, boss),
    bar: bar?.phase,
    enraged: bar?.enraged,
  };
}

describe('the shown boss phase is the phase of the fight', () => {
  test('a zone boss changes at 66 and 33 percent health', () => {
    const sim = refSim(42);
    invulnerable(sim);
    const boss = spawn(sim, 'understudy', 12, 15, { awake: true });
    registerLiveBoss(sim, boss, { zoneId: 'corroded_noir', seed: 42 });
    step(sim, actions());
    const max = must(boss.get(Health)).max;
    const hitTo = (share: number): void => {
      boss.set(Health, { hp: Math.floor(max * share) + 1, max });
      damageEnemy(sim, boss, 1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    };

    hitTo(0.67);
    expect(shownPhases(sim, boss)).toEqual({ fight: 1, bar: 1, enraged: false });
    hitTo(0.655);
    expect(hpOf(boss) / max).toBeGreaterThanOrEqual(0.65);
    expect(shownPhases(sim, boss)).toEqual({ fight: 2, bar: 2, enraged: false });
    run(sim, actions(), 60);
    hitTo(0.32);
    expect(hpOf(boss) / max).toBeGreaterThan(0.3);
    expect(shownPhases(sim, boss)).toEqual({ fight: 3, bar: 3, enraged: true });
  });

  test('the Pale Sovereign changes at 75 and 40 percent health', () => {
    const sim = refSim(7);
    sim.god = true;
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
    run(sim, actions(), 2);
    const boss = must(must(finaleRuntime(sim)).boss);
    const max = must(boss.get(Health)).max;
    const at = (share: number) => {
      boss.set(Health, { hp: max * share, max });
      run(sim, actions(), 1);
      return shownPhases(sim, boss);
    };
    expect(at(0.8)).toMatchObject({ fight: 1, bar: 1, enraged: false });
    expect(at(0.7)).toMatchObject({ fight: 2, bar: 2, enraged: false });
    expect(at(0.38)).toMatchObject({ fight: 3, bar: 3, enraged: true });
  });
});
