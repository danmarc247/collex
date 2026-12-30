/** Shader of the red rim after a hit on the player. See `woundEdge.ts`. */
import { abs, Fn, float, floor, fract, If, mix, sin, step, uniform, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { WOUND, type WoundFrame } from './woundEdge';

const ROWS = 46;

export function createWoundNode() {
  const uLevel = uniform(0);
  const uSeed = uniform(0);
  const uAspect = uniform(16 / 9);
  const uColor = uniform(new THREE.Color(0xffffff));

  const dice = (v: Node<'float'>, salt: number) =>
    fract(sin(v.mul(127.1).add(uSeed.mul(31.7)).add(salt)).mul(43758.5453));

  return {
    apply(rgb: Node<'vec3'>, at: Node<'vec2'>): Node<'vec3'> {
      return Fn(() => {
        const c = vec3(rgb).toVar();
        If(uLevel.greaterThan(0), () => {
          const from = float(0.5).sub(abs(at.sub(0.5)));
          const side = step(0.5, at.x);
          // Two sizes of rows, so the tear looks ripped and not combed. The cube makes long ones rare.
          const row = floor(at.y.mul(ROWS)).add(side.mul(97));
          const fine = floor(at.y.mul(ROWS * 3)).add(side.mul(41));
          const long = dice(row, 3);
          const reach = long.mul(long).mul(long).mul(WOUND.row).mul(dice(fine, 5).mul(0.35).add(0.65));
          const column = dice(floor(at.x.mul(ROWS * 1.6)), 7);
          const tooth = column.mul(column).mul(WOUND.tooth);
          const red = step(from.x.mul(uAspect), reach.add(WOUND.rim).mul(uLevel)).max(
            step(from.y, tooth.add(WOUND.rim * 0.5).mul(uLevel)),
          );
          const tone = uColor.mul(dice(row, 11).mul(0.6).add(0.3));
          c.assign(mix(c, tone, red.mul(uLevel.sqrt().mul(WOUND.opacity))));
        });
        return c;
      })() as unknown as Node<'vec3'>;
    },
    set(frame: Readonly<WoundFrame> | undefined, aspect: number): void {
      uLevel.value = frame?.level ?? 0;
      if (!frame || frame.level <= 0) return;
      uSeed.value = frame.seed;
      uColor.value.setHex(frame.color);
      uAspect.value = aspect;
    },
  };
}
