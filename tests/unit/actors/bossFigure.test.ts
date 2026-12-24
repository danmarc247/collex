/** The figure of a boss: it reads the attacks of the simulation and moves with them. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import {
  BossHits,
  BossWatch,
  bossCage,
  createBossFigure,
  immuneGlow,
  SHELL_RADIUS,
} from '../../../src/game/view/actors/bossFigure';
import { bossSpecForSector } from '../../../src/game/view/actors/bossModels';
import { BOSS_CLIPS, BOSS_MOTION } from '../../../src/game/view/actors/bossMotion';
import type { CharacterRig } from '../../../src/game/view/actors/character';
import { observedEnemy, observeWorld } from '../../../src/sim/observations';
import {
  getLiveBossState,
  type LiveBossAttackTelegraph,
  registerLiveBoss,
} from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { must, type SimInternal } from '../../../src/sim/systems/internal';
import { refSim } from '../sim/helpers';

const chase = { state: 'chase', steps: 0, speed: 0, attack: 0, windup: 0 } as const;

function bossInArena() {
  const sim = refSim(7) as SimInternal;
  const boss = spawnEnemy(sim, 'understudy', 5, 5, { pack: 1, elite: true, level: 5, awake: true, angle: 0 });
  registerLiveBoss(sim, boss, { zoneId: 'corroded_noir' });
  const live = getLiveBossState(sim.world, boss);
  if (!live) throw new Error('no boss state');
  return { sim, boss, live };
}

test('it follows a Sector attack from the warning over the blow back to rest', () => {
  const { sim, boss, live } = bossInArena();
  const watch = new BossWatch();
  const cast = (now: number, progress: number | null) => {
    live.activeAttackTelegraph =
      progress === null ? null : ({ progress, active: true } as unknown as LiveBossAttackTelegraph);
    return watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, now).cast;
  };
  expect(cast(0, null)).toBeNull();
  expect(cast(1, 0.2)).toMatchObject({ progress: 0.2, struck: -1 });
  expect(cast(30, 1)).toMatchObject({ struck: 0 });
  expect(cast(34, 1)).toMatchObject({ struck: 4 });
  expect(cast(40, null)).toMatchObject({ over: 0 });
  expect(cast(50, null)).toMatchObject({ over: 10 });
  expect(cast(41 + BOSS_MOTION.castRecoverSteps, null)).toBeNull();
  // A warning that is called off leaves no blow behind.
  expect(cast(100, 0.6)).toMatchObject({ struck: -1 });
  expect(cast(101, null)).toBeNull();
  sim.world.destroy();
});

test('it counts the steps since the last phase change', () => {
  const { sim, boss, live } = bossInArena();
  const watch = new BossWatch();
  expect(watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 0).shifted).toBe(-1);
  live.invulnTicks = 48;
  expect(watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 10).shifted).toBe(0);
  live.invulnTicks = 28;
  expect(watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 30).shifted).toBe(20);
  live.invulnTicks = 0;
  watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 60);
  live.invulnTicks = 48;
  expect(watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 900).shifted).toBe(0);
  sim.world.destroy();
});

test('hits light it up at most three times a second, and weaker with reduced flashing', () => {
  const peaks = (calm: boolean) => {
    const hits = new BossHits();
    const out: number[] = [];
    let before = 0;
    // Ten hits a second for two seconds, seen at 60 frames a second.
    for (let i = 0; i < 120; i++) {
      const now = i / 60;
      const v = hits.read(Math.floor(i / 6) / 10, now, calm);
      expect(v).toBeLessThanOrEqual(1);
      if (v > before) out.push(v);
      before = v;
    }
    return out;
  };
  expect(peaks(false).length).toBeGreaterThanOrEqual(5);
  expect(peaks(false).length).toBeLessThanOrEqual(6);
  expect(Math.max(...peaks(true))).toBeLessThan(0.5);
  expect(Math.max(...peaks(true))).toBeGreaterThan(0.1);
  // Without a hit it stays dark.
  expect(new BossHits().read(-1e9, 5, false)).toBe(0);
});

test('the glow of an immune boss swings at most three times a second, and not at all with reduced flashing', () => {
  const light = Array.from({ length: 601 }, (_, i) => immuneGlow(i / 60, false));
  const tops = light.filter(
    (v, i) => i > 0 && i < 600 && v > (light[i - 1] ?? 0) && v >= (light[i + 1] ?? 0),
  );
  expect(tops.length).toBeGreaterThan(5);
  expect(tops.length).toBeLessThanOrEqual(30);
  expect(new Set(Array.from({ length: 60 }, (_, i) => immuneGlow(i / 60, true))).size).toBe(1);
});

test.each([2.75, 4.9])('the cage of an immune boss encloses a figure of %s m', (height) => {
  const m = new THREE.Matrix4();
  for (let t = 0; t < 2; t += 0.1) {
    bossCage(m, 3, 4, height, t, false);
    const centre = new THREE.Vector3().setFromMatrixPosition(m);
    const radius = new THREE.Vector3().setFromMatrixScale(m).x * SHELL_RADIUS;
    expect(centre.x).toBe(3);
    expect(centre.z).toBe(4);
    expect(centre.y + radius).toBeGreaterThan(height);
    expect(radius).toBeLessThan(height * 0.7);
  }
});

test('the figure moves with its rig, casts its shadow and leaves nothing behind', () => {
  const root = new THREE.Group();
  const arm = new THREE.Bone();
  arm.name = 'Arm_R';
  const plate = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial());
  arm.add(plate);
  root.add(arm);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1, 0, 0));
  const clips = BOSS_CLIPS.map(
    (name) =>
      new THREE.AnimationClip(name, 1, [
        new THREE.QuaternionKeyframeTrack('Arm_R.quaternion', [0, 1], [0, 0, 0, 1, ...q.toArray()]),
      ]),
  );
  const rig = {
    root: new THREE.Group(),
    lean: new THREE.Group(),
    afterUpdate: null,
  } as unknown as CharacterRig;
  rig.root.add(rig.lean);
  const figure = createBossFigure({ spec: bossSpecForSector(3), root, clips, dispose() {} }, rig, 0.5, true);
  expect(figure.meshes).toHaveLength(1);
  expect(figure.meshes[0]?.castShadow).toBe(true);
  expect(figure.group.parent).toBe(rig.lean);
  expect(figure.group.scale.y).toBe(2);

  figure.motion.follow({ ...chase, state: 'recover', steps: 999, shifted: -1, cast: null, dead: -1 });
  rig.afterUpdate?.(1 / 60);
  const moved = figure.group.getObjectByName('Arm_R')?.quaternion;
  expect(moved?.angleTo(q)).toBeLessThan(0.01);
  expect(arm.quaternion.angleTo(new THREE.Quaternion())).toBe(0);

  figure.dispose();
  expect(figure.group.parent).toBeNull();
  expect(rig.afterUpdate).toBeNull();
});
