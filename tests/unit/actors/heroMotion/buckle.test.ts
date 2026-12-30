import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FROM, HARD, reactor } from '../../fixtures/reactionPuppet';
import { puppet } from '../../fixtures/stancePuppet';

const DEG = 180 / Math.PI;

describe('The standin falls with its weight', () => {
  // Scenario: Knees before the upper body
  it.each(Object.entries(FROM))(
    'hit from the %s: knees, then a moment on them, then the rest',
    async (_, from) => {
      const r = await reactor('standin', { calm: false });
      const knees: number[] = [];
      const chest: number[] = [];
      r.kill({ ...HARD, ...from }, 60, 'halberd', () => {
        knees.push(Math.max(r.at('lowerlegl').y, r.at('lowerlegr').y) / r.p.height);
        chest.push(r.at('chest').y / r.p.height);
      });
      const kneels = knees.findIndex((y) => y < 0.12);
      const lies = chest.findIndex((y) => y < 0.2);
      expect(kneels).toBeGreaterThan(5);
      expect(kneels).toBeLessThan(16);
      expect(lies - kneels).toBeGreaterThan(6);
      expect(lies).toBeLessThan(36);
      // On its knees the upper body is still up.
      expect(chest[kneels]).toBeGreaterThan(0.33);
    },
  );
});

describe('The standin walks with its weight', () => {
  // Scenario: Hips against shoulders
  it('turns the shoulders against the hips and sags as a foot lands', async () => {
    const p = await puppet('standin');
    p.play('chase', 60, { speed: 3 });
    const yaw = (name: string) => {
      const q = p.bone(name).getWorldQuaternion(new THREE.Quaternion());
      return new THREE.Euler().setFromQuaternion(q, 'YXZ').y * DEG;
    };
    const twist: number[] = [];
    const hips: number[] = [];
    p.play('chase', 180, { speed: 3 }, () => {
      twist.push(yaw('chest') - yaw('hips'));
      hips.push(p.at('hips').y / p.height);
    });
    expect(Math.max(...twist) - Math.min(...twist)).toBeGreaterThan(45);
    expect(Math.max(...hips) - Math.min(...hips)).toBeGreaterThan(0.03);
  });
});
