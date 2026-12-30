import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ENEMY_STATS } from '../../../../src/sim/tuning';
import { FROM, LIGHT, reactor } from '../../fixtures/reactionPuppet';
import { puppet } from '../../fixtures/stancePuppet';

const DEG = 180 / Math.PI;

type Reactor = Awaited<ReturnType<typeof reactor>>;
const facing = (r: Reactor) => r.p.bone('chest').getWorldQuaternion(new THREE.Quaternion());

describe('Common enemies strike and suffer with their body', () => {
  // Scenario: Step into the blow
  it('a standin steps into its blow on a planted rear foot', async () => {
    for (const attack of [0, 1]) {
      const p = await puppet('standin');
      p.play('idle', 60);
      const feet = () => [p.at('footl').z, p.at('footr').z].sort((a, b) => a - b) as [number, number];
      const guard = feet();
      p.play('windup', ENEMY_STATS.standin.windup, { attack });
      p.play('strike', ENEMY_STATS.standin.active, { attack });
      const blow = feet();
      expect(blow[1] - guard[1]).toBeGreaterThan(0.25);
      expect(Math.abs(blow[0] - guard[0])).toBeLessThan(0.05);
    }
  });

  // Scenario: Light hit in a crowd
  it('a light hit turns the chest at once and lets go within a second', async () => {
    const [a, still] = [await reactor('standin', { calm: false }), await reactor('standin', { calm: false })];
    const turned = () => facing(a).angleTo(facing(still)) * DEG;
    a.hit({ ...LIGHT, ...FROM.front }, 'halberd');
    a.wait(2);
    still.wait(2);
    expect(turned()).toBeGreaterThan(8);
    a.wait(58);
    still.wait(58);
    expect(turned()).toBeLessThan(2);
  });

  // Scenario: No two alike
  it('two seeds walk differently, one seed always the same', async () => {
    const steps = async (seed: number) => {
      const p = await puppet('standin', { seed });
      const ahead: number[] = [];
      p.play('chase', 240, { speed: 3 }, () => ahead.push(p.at('footl').z - p.at('footr').z));
      return ahead;
    };
    const lands = (h: number[]) => h.flatMap((y, i) => (i && y > 0 && (h[i - 1] as number) <= 0 ? [i] : []));
    const beat = (h: number[]) => {
      const l = lands(h);
      return ((l.at(-1) as number) - (l[0] as number)) / (l.length - 1);
    };
    const [a, b, again] = [await steps(0.3), await steps(0.62), await steps(0.3)];
    expect(again).toEqual(a);
    expect(Math.abs(beat(a) - beat(b))).toBeGreaterThan(0.4);
  });
});
