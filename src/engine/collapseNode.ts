/** The Collapse of the finale and the snap to black that ends it, drawn over the finished picture. */
import { abs, cos, float, If, mix, sin, smoothstep, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** Waves of the Collapse corridor in radians a second. Together they stay at 2.5 full-screen flashes a second. */
export const CORRIDOR = { x: 7, y: 5 } as const;

export interface CollapseUniforms {
  uCollapse: Node<'float'>;
  uCollapseTime: Node<'float'>;
  uCollapseFade: Node<'float'>;
  uCollapseSnap: Node<'float'>;
}

/** Call inside an `Fn`; `color` is changed in place. */
export function drawCollapse(
  color: Node<'vec3'> & { assign(value: Node<'vec3'>): void },
  centered: Node<'vec2'>,
  d: Node<'float'>,
  { uCollapse, uCollapseTime, uCollapseFade, uCollapseSnap }: CollapseUniforms,
): void {
  // finale collapse Sequence (Design Bible Section 9):
  // Phase A (Sodium Burn -> arterial crimson), Phase B (monochrome slit & edge bleed), Phase C (optical whiteout).
  If(uCollapse.greaterThan(0), () => {
    const cProg = uCollapse;
    const phaseA = smoothstep(0.0, 0.35, cProg);
    const phaseB = smoothstep(0.32, 0.72, cProg);
    const phaseC = smoothstep(0.65, 1.0, cProg);
    const sodiumBurn = vec3(1.0, 0.7, 0.28)
      .mul(float(1).sub(phaseB))
      .add(vec3(1.0, 0.14, 0.26).mul(phaseB));
    const slit = smoothstep(0.0, 0.08, abs(centered.y)).oneMinus().mul(phaseB);
    const corridor = sin(abs(centered.x).mul(38).sub(uCollapseTime.mul(CORRIDOR.x)))
      .mul(0.5)
      .add(0.5)
      .mul(
        cos(centered.y.mul(22).add(uCollapseTime.mul(CORRIDOR.y)))
          .mul(0.5)
          .add(0.5),
      );
    const silverTrace = mix(
      vec3(0.88, 0.9, 0.92),
      vec3(0.1, 0.88, 0.82),
      smoothstep(
        0.55,
        0.95,
        sin(uCollapseTime.mul(5.3).add(d.mul(12)))
          .mul(0.5)
          .add(0.5),
      ),
    );
    const burned = mix(color, color.mul(sodiumBurn).add(sodiumBurn.mul(0.28)), phaseA.mul(0.75));
    const bleached = burned
      .add(vec3(0.96, 0.96, 0.97).mul(slit.mul(1.8)))
      .add(silverTrace.mul(corridor).mul(phaseB.mul(1.4)));
    const overexposed = bleached.add(vec3(0.96, 0.96, 0.97).mul(phaseC.mul(phaseC).mul(5.5)));
    const shown = mix(color, overexposed, smoothstep(0.0, 0.01, cProg));
    color.assign(shown.mul(float(1).sub(uCollapseFade)));
  });

  // The Snap: hairline cyan streak shrinking to a single pixel dot, then pure #000000.
  If(uCollapseSnap.greaterThan(0), () => {
    const snapW = float(0.5)
      .mul(float(1).sub(smoothstep(0.0, 0.85, uCollapseSnap)))
      .max(0.0012);
    const snapH = float(0.012)
      .mul(float(1).sub(smoothstep(0.0, 0.9, uCollapseSnap)))
      .max(0.0018);
    const lineMask = smoothstep(snapW.mul(0.35), snapW, abs(centered.x))
      .oneMinus()
      .mul(smoothstep(snapH.mul(0.35), snapH, abs(centered.y)).oneMinus())
      .mul(float(1).sub(smoothstep(0.88, 0.96, uCollapseSnap)));
    const snapColor = vec3(0.1, 0.95, 0.9).mul(lineMask.mul(3.5));
    color.assign(mix(color, snapColor, smoothstep(0.0, 0.02, uCollapseSnap)));
  });
}
