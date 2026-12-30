import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CONTOUR, edgesOf, withContour } from '../../../src/game/view/ink/edges';

const widest = (g: THREE.BufferGeometry) => Math.max(...edgesOf(g).width);

describe('contour of a shape', () => {
  it('moves all faces of a hard edge the same way, so that the line does not tear open', () => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const { out } = edgesOf(box);
    const at = box.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const wanted = new THREE.Vector3().fromBufferAttribute(at, i).normalize();
      expect(wanted.distanceTo(new THREE.Vector3().fromArray(out, i * 3))).toBeLessThan(1e-4);
    }
  });

  it('is as wide as it gets on a body, thin on an aerial and absent on a wire', () => {
    const body = widest(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12));
    const aerial = widest(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6));
    const tilted = widest(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6).rotateZ(0.7).rotateX(0.4));
    expect(body).toBe(1);
    expect(aerial).toBeGreaterThan(0);
    expect(aerial).toBeLessThan(0.5);
    // Its thickness counts, not the box around it.
    expect(tilted).toBeCloseTo(aerial, 1);
    expect(widest(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 6))).toBe(0);
  });

  it('adds every face once, turned inside out, and keeps lamps free', () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const [corners, faces] = [g.getAttribute('position').count, g.index?.count as number];
    withContour(g);
    expect(g.index?.count).toBe(faces * 2);
    const line = g.getAttribute(CONTOUR);
    for (let i = 0; i < line.count; i++) expect(line.getX(i) > 0).toBe(i >= corners);
    const turned = [0, 1, 2].map((k) => (g.index?.getX(faces + k) as number) - corners);
    const own = [0, 1, 2].map((k) => g.index?.getX(k));
    const same = turned.map((c) => g.getAttribute('position').getX(c));
    expect(same).toEqual([own[0], own[2], own[1]].map((c) => g.getAttribute('position').getX(c as number)));

    const lamp = withContour(new THREE.BoxGeometry(1, 1, 1), { skip: () => true });
    expect(lamp.index?.count).toBe(faces);
  });

  it('keeps parts of different joints apart, even where they touch', () => {
    const g = new THREE.PlaneGeometry(1, 1, 2, 1).toNonIndexed();
    const joint = (i: number) => (g.getAttribute('position').getX(i - (i % 3)) < 0 ? 0 : 1);
    expect(edgesOf(g, { group: joint }).width).toHaveLength(g.getAttribute('position').count);
  });
});
