/** Marks of rank and the additions of rare gear. Change: openspec/changes/asset-renewal. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { castArsenal } from '../../../src/game/view/actors/arsenal/arsenal';
import { castModel } from '../../../src/game/view/actors/foundry';
import { ELITE_MARK, LEADER_MARK, markSlip } from '../../../src/game/view/actors/ornaments';

const boxOf = (g: THREE.BufferGeometry) =>
  new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
const sizeOf = (key: string) => boxOf(castArsenal(key)).getSize(new THREE.Vector3());

describe('Marks of rank', () => {
  test('an elite is tall and narrow, a leader far wider: the outline alone tells them apart', () => {
    const elite = sizeOf(ELITE_MARK);
    const leader = sizeOf(LEADER_MARK);
    expect(elite.y).toBeGreaterThan(elite.x * 1.8);
    expect(leader.x).toBeGreaterThan(leader.y);
    expect(leader.x).toBeGreaterThan(elite.x * 2.5);
  });
  test('neither is symmetric, and neither covers the face', () => {
    for (const key of [ELITE_MARK, LEADER_MARK]) {
      const box = boxOf(castArsenal(key));
      expect(Math.abs(box.max.x + box.min.x)).toBeGreaterThan(0.3);
      expect(box.max.z).toBeLessThan(0);
    }
  });
  test('they sway a little, and stand still with reduced motion', () => {
    for (let t = 0; t < 20; t += 0.05) {
      expect(Math.abs(markSlip(t, 0.3, false))).toBeLessThan(0.3);
      expect(markSlip(t, 0.3, true)).toBe(0);
    }
  });
});

describe('Rare gear', () => {
  test.each(['head', 'chest', 'gloves', 'boots', 'lanyard'])(
    '%s has one addition with a polished or lit part',
    (slot) => {
      const g = castModel(`${slot}_rare`);
      const pbr = g.getAttribute('pbr');
      let smooth = 0;
      for (let i = 0; i < pbr.count; i++) if (pbr.getX(i) <= 0.24) smooth++;
      expect(smooth).toBeGreaterThan(0);
      expect(pbr.count / 3).toBeLessThan(120);
    },
  );
  test('the visor stays free', () => {
    const box = boxOf(castModel('head_rare'));
    expect(box.min.x).toBeGreaterThan(0.1);
    expect(box.max.z).toBeLessThan(0.02);
  });
});
