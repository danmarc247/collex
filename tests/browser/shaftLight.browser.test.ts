import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { serviceSites } from '../../src/game/view/level/serviceDrops';
import { floorDistance, floorOf } from '../../src/game/view/level/towers/sightLine';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { createChasms, shaftSites } from '../../src/game/view/level/weather/chasms';
import { createLeaks } from '../../src/game/view/level/weather/leaks';
import { buildLevel } from '../../src/sim/level';

test('shaft mouths stay off the route, fire and acid move below the lip, and water falls from the pipe', async () => {
  const level = buildLevel('tenement', 12, 0);
  const sites = serviceSites(level);
  const found = shaftSites(level, sites);
  const first = found[0];
  if (!first) throw Error('missing shaft');
  const floor = floorOf(level);
  for (const p of found) expect(floorDistance(floor, p.x, p.z)).toBeGreaterThan(Math.hypot(2.4, 0.825));
  const r = new THREE.WebGPURenderer({ forceWebGL: import.meta.env.VITE_GRADE_WEBGPU !== '1' });
  await r.init();
  r.setSize(256, 256);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) throw Error('canvas unavailable');
  const u = createLevelUniforms();
  try {
    for (const id of ['ferrofluid_forge', 'splintered_web', 'cyanotype_vault'] as const) {
      const water = id === 'cyanotype_vault';
      const part = water
        ? createLeaks([{ ...first, pipe: { ...first, height: 0.78 }, turn: 0, height: 0.886 }], u)
        : createChasms(id, level, sites, u);
      if (!part) throw Error(id);
      const scene = new THREE.Scene();
      scene.add(part.mesh);
      cam.position.set(first.x, water ? 1.7 : 10, first.z + (water ? 2 : 1));
      cam.lookAt(first.x, water ? 0.4 : 3.2, first.z);
      const sample = async (t: number) => {
        u.airTime.value = t;
        await new Promise(requestAnimationFrame);
        r.render(scene, cam);
        g.drawImage(r.domElement, 0, 0);
        return g.getImageData(0, 0, 256, 256).data;
      };
      const before = await sample(0.18);
      const after = await sample(water ? 0.51 : 1.75);
      const still = await sample(water ? 0.51 : 1.75);
      let changes = 0,
        unstable = 0;
      for (let i = water ? 2 : id === 'ferrofluid_forge' ? 0 : 1; i < before.length; i += 4) {
        if (Math.abs((before[i] ?? 0) - (after[i] ?? 0)) > 5) changes++;
        if (after[i] !== still[i]) unstable++;
      }
      expect(changes, id).toBeGreaterThan(water ? 8 : 80);
      expect(unstable, id).toBe(0);
      part.dispose();
    }
  } finally {
    r.dispose();
  }
});
