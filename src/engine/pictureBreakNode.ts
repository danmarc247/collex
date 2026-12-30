/** Shader of the seven disturbances: where the picture is read, and the torn colour. See `pictureBreak.ts`. */
import {
  abs,
  exp,
  Fn,
  float,
  floor,
  fract,
  If,
  length,
  mix,
  sin,
  step,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { BREAK, BREAK_KINDS, type BreakFrame, type BreakKind } from './pictureBreak';

export function createBreakNode() {
  const uKind = uniform(-1);
  const uAmount = uniform(0);
  const uRim = uniform(0);
  const uAge = uniform(0);
  const uSeed = uniform(0);
  const uTorn = uniform(new THREE.Vector3(0.8, 0.8, 0.84));

  let tone = -1;

  /** 0..1, another value for each cell and each start. */
  const dice = (v: Node<'float'>, salt: number) =>
    fract(sin(v.mul(127.1).add(uSeed.mul(31.7)).add(salt)).mul(43758.5453));
  const is = (kind: BreakKind) => uKind.sub(BREAK_KINDS.indexOf(kind)).abs().lessThan(0.5);

  /** Offset of the place that is read, -1..1, before strength and reach. */
  const offset = Fn(([at]: [Node<'vec2'>]) => {
    const out = vec2(0, 0).toVar();
    const c = at.sub(0.5).toVar();
    const beat = floor(uAge.mul(18));
    If(is('melee'), () => {
      // Wide slabs slip sideways, the whole picture jolts with them.
      const slab = floor(at.y.add(c.x.mul(0.18)).mul(7));
      out.assign(vec2(dice(slab, 1).sub(0.5).mul(2).add(0.3), dice(slab, 2).sub(0.5).mul(0.3)));
    })
      .ElseIf(is('shockwave'), () => {
        // A ring of bent picture runs outwards.
        const r = length(c.mul(vec2(1.7, 1))).max(0.001);
        const band = r.sub(uAge.mul(2.4).add(0.12)).div(0.16);
        out.assign(
          c
            .div(r)
            .mul(exp(band.mul(band).negate()))
            .mul(-1.1),
        );
      })
      .ElseIf(is('laser'), () => {
        // Columns smear away from a burnt line.
        const line = dice(float(3), 5).mul(0.3).add(0.35).add(c.x.mul(0.25));
        const from = at.y.sub(line);
        const column = dice(floor(at.x.mul(70)), 3);
        out.assign(
          vec2(
            0,
            from
              .sign()
              .mul(exp(abs(from).mul(-2.2)))
              .mul(column.mul(1.3).add(0.2))
              .negate(),
          ),
        );
      })
      .ElseIf(is('projectile'), () => {
        // Small blocks scatter round a hole that closes.
        const cell = floor(at.mul(vec2(26, 15)));
        const id = cell.x.add(cell.y.mul(57));
        const near = float(1)
          .sub(length(c.mul(vec2(1.5, 1))).div(0.75))
          .clamp(0, 1);
        out.assign(vec2(dice(id, 7).sub(0.5), dice(id, 8).sub(0.5)).mul(2.6).mul(near));
      })
      .ElseIf(is('explosion'), () => {
        // Thrown apart in large blocks.
        const cell = floor(at.mul(vec2(9, 5)));
        const id = cell.x.add(cell.y.mul(23));
        out.assign(
          c
            .mul(-1.3)
            .add(vec2(dice(id, 9).sub(0.5), dice(id, 10).sub(0.5)).mul(1.4))
            .mul(dice(id, 11).add(0.35)),
        );
      })
      .ElseIf(is('hazard'), () => {
        // Rows drift like a lost signal.
        const row = floor(at.y.mul(64));
        out.assign(
          vec2(
            sin(at.y.mul(11).add(uAge.mul(9)))
              .mul(0.55)
              .add(dice(row.add(beat.mul(17)), 12).sub(0.5)),
            0,
          ),
        );
      })
      .Else(() => {
        // The picture sags and runs down in columns.
        const column = dice(floor(at.x.mul(38)), 13);
        out.assign(vec2(sin(at.y.mul(16)).mul(0.08), column.mul(column).mul(1.2).add(0.12)));
      });
    return out;
  });

  /** Folds the edges back in, so no empty border appears. */
  const fold = (p: Node<'vec2'>) => {
    const q = abs(p);
    return float(1).sub(abs(float(1).sub(q)));
  };

  return {
    /** Where the picture is read for the screen place `at`. */
    place(at: Node<'vec2'>): Node<'vec2'> {
      return Fn(() => {
        const p = vec2(at).toVar();
        If(uAmount.greaterThan(0), () => {
          p.assign(fold(at.add(offset(at).mul(uAmount.mul(BREAK.reach)))));
        });
        return p;
      })() as unknown as Node<'vec2'>;
    },
    /** Torn seams in the colour of the Zone, and the still rim of the calm settings. */
    tear(rgb: Node<'vec3'>, at: Node<'vec2'>): Node<'vec3'> {
      return Fn(() => {
        const c = vec3(rgb).toVar();
        If(uAmount.greaterThan(0), () => {
          const moved = length(offset(at)).mul(uAmount);
          const seam = step(0.93, dice(floor(at.y.mul(150)), 21)).mul(moved.min(1));
          const light = c.dot(vec3(0.299, 0.587, 0.114));
          // The same brightness in another colour: a seam never flashes.
          c.assign(mix(c, uTorn.mul(light), seam.mul(0.8)));
        });
        If(uRim.greaterThan(0), () => {
          const side = abs(at.sub(0.5)).mul(2);
          const deep = float(1).sub(side.x.max(side.y));
          const teeth = dice(floor(at.x.add(at.y.mul(1.7)).mul(44)), 23)
            .mul(0.022)
            .add(0.008);
          c.assign(mix(c, uTorn.mul(0.3), step(deep, teeth)));
        });
        return c;
      })() as unknown as Node<'vec3'>;
    },
    set(frame: Readonly<BreakFrame> | undefined, torn: number | undefined): boolean {
      uKind.value = frame?.kind ?? -1;
      uAmount.value = frame?.amount ?? 0;
      uRim.value = frame?.rim ?? 0;
      uAge.value = frame?.age ?? 0;
      uSeed.value = frame?.seed ?? 0;
      if (torn !== undefined && torn !== tone) {
        tone = torn;
        const c = new THREE.Color(torn);
        uTorn.value.set(c.r, c.g, c.b);
      }
      return uAmount.value > 0 || uRim.value > 0;
    },
  };
}
