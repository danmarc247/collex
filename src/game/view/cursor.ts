/**
 * Diegetic 3D ground cursor & target reticle: sits flat on the wet floor so top-down ARPG
 * movement and targeting feel immediate and tactile.
 *
 * Modes:
 *  - ground: crisp cyan reticle tracking the mouse on the floor
 *  - enemy:  pulsing pale lock-on ring around the hovered enemy
 *  - station: amber interact ring around a hovered station / vendor / gate
 */

import * as THREE from 'three/webgpu';
import { volume } from './atmosphere';

export type CursorMode = 'hidden' | 'ground' | 'enemy' | 'station';

export interface GroundCursor {
  update(
    mode: CursorMode,
    x: number,
    z: number,
    time: number,
    moveGoal: { x: number; z: number } | null,
    opacity?: number,
  ): void;
  dispose(): void;
}

const COLORS: Record<Exclude<CursorMode, 'hidden'>, number> = {
  ground: 0x18e0d0,
  /** Not red: crimson on the ground is the marker of an enemy attack. */
  enemy: 0xf2eee6,
  station: 0xffb347,
};

export function createGroundCursor(scene: THREE.Scene): GroundCursor {
  const group = new THREE.Group();
  group.name = 'ground-cursor';
  scene.add(group);

  // Razor-thin minimal tactical reticle ring (zero bulky cartoon bullseye).
  const ringGeo = volume('aim').scale(0.305, 0.305, 0.305);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicNodeMaterial({
    color: COLORS.ground,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.045;
  group.add(ring);

  // Pinpoint center dot.
  const dotGeo = volume('centre').scale(0.032, 0.032, 0.032);
  dotGeo.rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicNodeMaterial({
    color: COLORS.ground,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dot = new THREE.Mesh(dotGeo, dotMat);
  dot.position.y = 0.048;
  group.add(dot);

  // Click-to-move destination marker.
  const goalGeo = volume('destination').scale(0.34, 0.34, 0.34);
  goalGeo.rotateX(-Math.PI / 2);
  const goalMat = new THREE.MeshBasicNodeMaterial({
    color: 0x18e0d0,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const goalMesh = new THREE.Mesh(goalGeo, goalMat);
  goalMesh.position.y = 0.04;
  goalMesh.visible = false;
  scene.add(goalMesh);

  return {
    update(mode, x, z, time, moveGoal, opacity = 1) {
      if (mode === 'hidden') {
        group.visible = false;
      } else {
        group.visible = true;
        ringMat.opacity = 0.55 * opacity;
        dotMat.opacity = 0.65 * opacity;
        group.position.set(x, 0, z);
        const c = COLORS[mode];
        ringMat.color.setHex(c);
        dotMat.color.setHex(c);
        const pulse =
          mode === 'enemy'
            ? 1.25 + Math.sin(time * 10) * 0.14
            : mode === 'station'
              ? 1.15 + Math.sin(time * 6) * 0.08
              : 0.82;
        ring.scale.setScalar(pulse);
        dot.visible = mode === 'ground';
      }

      if (moveGoal) {
        goalMesh.visible = true;
        goalMesh.position.set(moveGoal.x, 0.04, moveGoal.z);
        const s = 0.75 + ((time * 2.2) % 1) * 0.65;
        goalMesh.scale.setScalar(s);
        goalMat.opacity = opacity * Math.max(0, 0.75 * (1 - ((time * 2.2) % 1)));
      } else {
        goalMesh.visible = false;
      }
    },
    dispose() {
      group.removeFromParent();
      goalMesh.removeFromParent();
      ringGeo.dispose();
      ringMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      goalGeo.dispose();
      goalMat.dispose();
    },
  };
}
