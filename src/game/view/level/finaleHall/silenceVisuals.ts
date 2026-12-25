/**
 * Finale Silence beat 480 visuals (`openspec/specs/finale-stage/spec.md` "Silence beats"):
 * drives `u.waterStill` and `u.paintHover` and renders a hovering paint layer lifted cleanly
 * above the flooded floor. Reads only `PaintLayer.texture` (never the simulation `PaintGrid`)
 * and stays `visible = false` whenever `paintHover <= 0.001` so normal frames add 0 draw calls.
 */
import { cos, positionLocal, positionWorld, sin, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FINALE_CHAIR, type Level } from '../../../../sim/level';
import { finaleSilence } from '../../../../sim/systems';
import type { Sim } from '../../../../sim/world/sim';
import { paintGlow } from '../floor/floorMaterial';
import type { PaintLayer } from '../paint/paintLayer';
import type { LevelUniforms } from '../uniforms';
import { isFinaleArena } from './layout';

export interface FinaleSilenceVisuals {
  readonly mesh: THREE.Mesh;
  update(sim: Sim, dt: number, testMode: boolean): void;
  dispose(): void;
}

const HOVER_PLANE_SIZE = 38;
const HOVER_SEGMENTS = 32;
const HOVER_LIFT_M = 0.24;
const HOVER_RAMP_RATE = 1.6;
const HOVER_VISIBILITY_EPS = 0.001;

/** One transparent hover-paint sheet over the finale chamber. Null in every other level. */
export function createFinaleSilenceVisuals(
  parent: THREE.Object3D,
  level: Level,
  paint: PaintLayer,
  u: LevelUniforms,
): FinaleSilenceVisuals | null {
  if (!isFinaleArena(level)) return null;

  const geometry = new THREE.PlaneGeometry(
    HOVER_PLANE_SIZE,
    HOVER_PLANE_SIZE,
    HOVER_SEGMENTS,
    HOVER_SEGMENTS,
  );
  geometry.rotateX(-Math.PI / 2);

  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    name: 'finale-hover-paint',
  });

  // Lift vertically and add a gentle spatial-phase bob driven by `u.airTime` (frozen in reducedMotion).
  const lift = u.paintHover.mul(HOVER_LIFT_M);
  const phase = positionLocal.x.mul(0.42).add(positionLocal.z.mul(0.37));
  const bob = sin(u.airTime.mul(1.15).add(phase))
    .mul(0.035)
    .add(cos(u.airTime.mul(0.78).sub(positionLocal.z.mul(0.48))).mul(0.02))
    .mul(u.paintHover);
  material.positionNode = vec3(positionLocal.x, positionLocal.y.add(lift).add(bob), positionLocal.z);

  const pc = paint.sample(positionWorld.xz);
  material.colorNode = pc.rgb.add(paintGlow(pc.rgb, pc.a).mul(0.65));
  material.opacityNode = pc.a.mul(u.paintHover);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'finale-hover-paint';
  mesh.position.set(FINALE_CHAIR.x, 0, FINALE_CHAIR.z);
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  parent.add(mesh);

  return {
    mesh,
    update(sim, dt, testMode) {
      const fs = finaleSilence(sim);
      const still = fs?.waterStill ? 1 : 0;
      if (testMode) {
        u.waterStill.value = still;
        u.paintHover.value = still;
      } else {
        const step = Math.min(1, Math.max(0, dt) * HOVER_RAMP_RATE);
        u.waterStill.value += (still - u.waterStill.value) * step;
        u.paintHover.value += (still - u.paintHover.value) * step;
        if (Math.abs(still - u.waterStill.value) < 1e-4) u.waterStill.value = still;
        if (Math.abs(still - u.paintHover.value) < 1e-4) u.paintHover.value = still;
      }
      mesh.visible = u.paintHover.value > HOVER_VISIBILITY_EPS;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
