/** Each support enemy carries its own gear in the running view. Spec: enemy-support-roles. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { SUPPORT_ROLES } from '../../src/shared/supportRoles';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { damageEnemy, spawnEnemy } from '../../src/sim/systems/combat';
import { setSupportRole } from '../../src/sim/systems/supportRoles';
import { noActions } from '../../src/sim/world/actions';

let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x30343a);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 4));
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
  camera.position.set(12, 8, 17);
  camera.lookAt(12, 0.6, 9);
  camera.updateMatrixWorld(true);
  ctx = { renderer, scene, camera, quality: QUALITY.low, testMode: true, reducedMotion: false };
});
afterAll(() => renderer.dispose());

test('plate, gun, antenna and horn: one shape per role, and a fallen plate lies down', async () => {
  const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
  const view = createActorsView(ctx, sim);
  try {
    await view.prepare(sim);
    ctx.scene.add(view.group);
    const enemies = SUPPORT_ROLES.map((role, i) => {
      const at = { pack: i, elite: false, level: 1, awake: false, angle: 0 };
      const e = spawnEnemy(sim, 'standin', 8 + i * 2.6, 9, at);
      setSupportRole(sim, e, role);
      return e;
    });
    let tick = 0;
    const draw = async () => {
      tick++;
      const frame: FrameInfo = {
        tick,
        alpha: 1,
        time: tick / 60,
        dt: 1 / 60,
        focus: { x: 12, z: 9 },
        azimuth: 0,
      };
      view.update(sim, sim.events, frame);
      renderer.render(ctx.scene, ctx.camera);
    };
    const gear = (role: string) => {
      const found: THREE.InstancedMesh[] = [];
      view.group.traverse((o) => {
        if (o instanceof THREE.InstancedMesh && o.name.endsWith(`support-${role}`)) found.push(o);
      });
      return found[0];
    };
    await draw();
    for (const role of SUPPORT_ROLES) expect(gear(role)?.count, role).toBe(1);
    const sizes = SUPPORT_ROLES.map((role) => {
      const g = gear(role)?.geometry;
      g?.computeBoundingBox();
      return g?.boundingBox
        ?.getSize(new THREE.Vector3())
        .toArray()
        .map((v) => v.toFixed(1))
        .join();
    });
    expect(new Set(sizes).size).toBe(4);

    const up = () => {
      const m = new THREE.Matrix4();
      gear('carrier')?.getMatrixAt(0, m);
      return new THREE.Vector3(0, 1, 0).transformDirection(m).y;
    };
    expect(up()).toBeGreaterThan(0.95);
    const shots: string | undefined = import.meta.env.VITE_SHOTS;
    if (shots) await page.screenshot({ path: `${shots}/support-roles.png` });
    const carrier = enemies[0];
    if (!carrier) throw Error('no carrier');
    damageEnemy(sim, carrier, 1, {
      crit: false,
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 200,
      leech: false,
    });
    step(sim, noActions());
    await draw();
    expect(up()).toBeLessThan(0.3);
  } finally {
    ctx.scene.remove(view.group);
    view.dispose();
    destroySim(sim);
  }
});
