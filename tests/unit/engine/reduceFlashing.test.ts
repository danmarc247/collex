import type * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { calmFlickerLevel, type Flicker, flickerLevel } from '../../../src/engine/flicker';
import { FlashLights } from '../../../src/game/view/fx/lights';
import { createHubLandmarksRig } from '../../../src/game/view/level/hubLandmarks';
import { computeFlickerLevels } from '../../../src/game/view/level/lights/flickerLevels';
import { buildLevel } from '../../../src/sim/level';

/** Largest difference between any two values at most 60 ticks apart. */
function maxChangePerSecond(series: readonly number[]): number {
  let worst = 0;
  for (let t = 0; t < series.length; t++) {
    const window = series.slice(t, t + 61);
    worst = Math.max(worst, Math.max(...window) - Math.min(...window));
  }
  return worst;
}

const FLICKERS: Flicker[] = ['steady', 'buzz', 'dying', 'strobe', 'pulse'];

describe('Reduce flashing: lights', () => {
  test('every kind dims by at most 10 % per second, at any light index', () => {
    for (const kind of FLICKERS)
      for (const index of [0, 1, 57, 199]) {
        const series = Array.from({ length: 1500 }, (_, t) => calmFlickerLevel(kind, index, t));
        expect(maxChangePerSecond(series), kind).toBeLessThanOrEqual(0.1);
        expect(Math.min(...series), kind).toBeGreaterThan(0.6);
        expect(Math.max(...series), kind).toBeLessThanOrEqual(1);
      }
  });

  test('Setting on in the outpost: no level light and no ceiling tube changes faster in 600 ticks', () => {
    const level = buildLevel('hub', 7, 0);
    expect(level.lights.some((l) => l.flicker !== 'steady')).toBe(true);
    const levels = new Float32Array(level.lights.length);
    const lights: number[][] = level.lights.map(() => []);
    const rig = createHubLandmarksRig();
    const tubes = tubeLevels(rig.group);
    const tubeSeries: number[][] = Array.from({ length: tubes.count }, () => []);
    for (let tick = 0; tick < 600; tick++) {
      computeFlickerLevels(level, tick, false, levels, true);
      for (const [i, s] of lights.entries()) s.push(levels[i] as number);
      rig.syncDiorama(0, false, 1 / 60, true);
      for (const [i, s] of tubeSeries.entries()) s.push(tubes.getX(i));
    }
    for (const s of [...lights, ...tubeSeries]) expect(maxChangePerSecond(s)).toBeLessThanOrEqual(0.1001);
    rig.dispose();
  });

  test('Applies at once: the next update follows the setting, both ways', () => {
    const level = buildLevel('hub', 7, 0);
    const out = new Float32Array(level.lights.length);
    const i = level.lights.findIndex((l) => l.flicker !== 'steady');
    const kind = level.lights[i]?.flicker as Flicker;
    computeFlickerLevels(level, 100, false, out, false);
    expect(out[i]).toBeCloseTo(flickerLevel(kind, i, 100), 5);
    computeFlickerLevels(level, 101, false, out, true);
    expect(out[i]).toBeCloseTo(calmFlickerLevel(kind, i, 101), 5);
    computeFlickerLevels(level, 102, false, out, false);
    expect(out[i]).toBeCloseTo(flickerLevel(kind, i, 102), 5);
  });

  test('explosions, zaps and muzzles light nothing up while it is on', () => {
    const lights = new FlashLights(2);
    const lit = () => lights.group.children.some((l) => (l as THREE.PointLight).intensity > 0);
    lights.flash('explosion', 0, 0, 1);
    lights.update(1.01);
    expect(lit()).toBe(true);
    lights.enabled = false;
    lights.update(1.02);
    expect(lit()).toBe(false);
    // A posing boss may borrow the lamps, because they rise and fall with the camera. Nothing stays behind.
    const lamp = { x: 1, y: 2, z: 3, color: 0xf0f2f5, intensity: 12 };
    lights.hold([lamp], 1.03);
    lights.update(1.03);
    expect(lights.group.children.map((l) => (l as THREE.PointLight).intensity)).toEqual([12, 0]);
    expect(lights.group.children[0]?.position.toArray()).toEqual([1, 2, 3]);
    lights.hold([], 1.04);
    lights.update(1.04);
    expect(lit()).toBe(false);
    lights.dispose();
  });
});

function tubeLevels(root: THREE.Object3D): THREE.InstancedBufferAttribute {
  let found: THREE.InstancedBufferAttribute | undefined;
  root.traverse((o) => {
    const attr = (o as THREE.Mesh).geometry?.getAttribute?.('aFlicker');
    if (attr) found = attr as THREE.InstancedBufferAttribute;
  });
  if (!found) throw new Error('no ceiling tubes');
  return found;
}
