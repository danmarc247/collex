// openspec: art-direction-overhaul, minor-figure-look "Hanging parts follow".

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CLASS, swayOf } from '../../../../src/game/view/actors/secondary/weights';

const none = new THREE.Matrix4();
const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d, 1, 6, 1).translate(x, y, z);
const part = (bone: string, swings = false) => ({ bone, local: none, swings });

/** The largest share among the corners in a range of heights. */
function most(g: THREE.BufferGeometry, sway: Float32Array | null, from: number, to: number, x = -9) {
  const p = g.getAttribute('position');
  let best = 0;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) >= from && p.getY(i) <= to && p.getX(i) > x) best = Math.max(best, (sway?.[i] ?? 0) % 2);
  return best;
}

// Scenario: Parts of a body are weighed
describe('what may lag', () => {
  test('a strip on the hips: its root holds, its end lags in full', () => {
    const g = mergeGeometries([box(0.4, 0.3, 0.3, 0, 0, 0), box(0.05, 0.7, 0.02, 0, -0.4, -0.16)]);
    const sway = swayOf(part('hips'), g, false);
    expect(most(g, sway, -0.8, -0.7)).toBeGreaterThan(0.9);
    expect(most(g, sway, -0.1, 0.2)).toBeLessThan(0.1);
    expect(Math.floor(((sway as Float32Array).at(-1) ?? 0) / 2)).toBe(CLASS.soft);
  });

  test('a spine on the back is stiff, the body it grows from is not touched', () => {
    const g = mergeGeometries([box(0.5, 0.5, 0.3, 0, 0.15, 0), box(0.04, 0.6, 0.04, 0.2, 0.7, -0.1)]);
    const sway = swayOf(part('chest'), g, false) as Float32Array;
    expect(most(g, sway, 0.95, 1.1)).toBeGreaterThan(0.8);
    const body = g.getAttribute('position');
    for (let i = 0; i < body.count; i++) if (Math.abs(body.getX(i)) > 0.23) expect(sway[i]).toBe(0);
    expect(Math.max(...sway)).toBeGreaterThanOrEqual(CLASS.stiff * 2);
  });

  test('claws at the wrist lag, a long blade along the forearm does not', () => {
    const blade = box(0.06, 1.0, 0.03, 0.1, 0.3, 0);
    const claw = box(0.03, 0.3, 0.03, -0.02, 0.5, 0);
    const g = mergeGeometries([box(0.12, 0.33, 0.12, 0, 0.16, 0), blade, claw]);
    const sway = swayOf(part('lowerarml'), g, false);
    expect(most(g, sway, 0.6, 0.66, -0.1)).toBeGreaterThan(0.1);
    expect(most(g, sway, -9, 9, 0.065)).toBe(0);
    expect(swayOf(part('lowerarml'), blade, false)).toBeNull();
    expect(swayOf(part('lowerarml'), g, true), 'the front leg of a hound').toBeNull();
    expect(swayOf(part('lowerlegl'), g, false)).toBeNull();
  });

  test('a tail of two pieces stays in one piece', () => {
    const near = box(0.05, 0.05, 0.4, 0, 0, -0.35);
    const far = box(0.03, 0.03, 0.4, 0, 0, -0.74);
    const g = mergeGeometries([box(0.4, 0.4, 0.3, 0, 0, 0), near, far]);
    const sway = swayOf(part('hips'), g, true) as Float32Array;
    const p = g.getAttribute('position');
    const at = (z: number, x: number) => {
      const i = Array.from({ length: p.count }, (_, k) => k).find(
        (k) => Math.abs(p.getZ(k) - z) < 1e-3 && Math.abs(Math.abs(p.getX(k)) - x) < 1e-3,
      ) as number;
      return (sway[i] as number) % 2;
    };
    expect(Math.abs(at(-0.55, 0.025) - at(-0.54, 0.015))).toBeLessThan(0.12);
    expect(at(-0.94, 0.015)).toBeGreaterThan(at(-0.55, 0.025));
  });

  test('a leg of a drone hangs from its own joint', () => {
    const g = box(0.05, 0.7, 0.05, 0, -0.35, 0);
    const sway = swayOf(part('body', true), g, false);
    expect(most(g, sway, -0.7, -0.69)).toBe(1);
    expect(most(g, sway, -0.05, 0)).toBeLessThan(0.02);
  });

  test('a baked _sway attribute overrides the geometry heuristic', () => {
    const g = box(0.4, 0.3, 0.3, 0, 0, 0);
    const count = g.getAttribute('position').count;
    const raw = new Float32Array(count * 2);
    raw[0] = CLASS.stiff;
    raw[1] = 0.75;
    g.setAttribute('_sway', new THREE.BufferAttribute(raw, 2));
    const sway = swayOf(part('chest'), g, false);
    expect(sway?.[0]).toBeCloseTo(CLASS.stiff * 2 + 0.75, 5);
    expect(sway?.[1]).toBe(0);
  });
});
