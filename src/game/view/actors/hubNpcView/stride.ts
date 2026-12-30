/** Turns legs and arms of a walking person at hip, knee and shoulder. */
import * as THREE from 'three/webgpu';
import { type CrewPivots, crewBody } from './crewBodies';
import type { HubNpcRuntimeSlot } from './types';

const shoulder = new THREE.Matrix4();
const hip = new THREE.Matrix4();
const knee = new THREE.Matrix4();
const frame = new THREE.Matrix4();
function pivot(m: THREE.Matrix4, y: number, angle: number) {
  m.makeRotationX(angle);
  m.setPosition(0, y * (1 - Math.cos(angle)), -y * Math.sin(angle));
}

/** The forward leg extends and the trailing knee folds during swing. Keep the heel down in stance. */
export function stride(batch: THREE.BatchedMesh, slot: HubNpcRuntimeSlot, body: THREE.Matrix4) {
  const at: CrewPivots = crewBody(slot.id).pivots;
  const swing = Math.sin(slot.animPhase) * slot.strideWeight;
  const lift = Math.cos(slot.animPhase) * slot.strideWeight;
  const amplitude = slot.id === 'kroll' ? 0.13 : slot.id === 'crate_courier' ? 0.19 : 0.27;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    // Swing opposite the advancing thigh. Loaded hands stay on the parcel.
    const rest = 1 - slot.strideWeight;
    const gesture = Math.sin(slot.idlePhase + side * 0.9);
    const reach =
      slot.id === 'crate_courier'
        ? 0
        : amplitude * side * swing +
          rest * (0.055 * gesture - (side > 0 ? 0.22 * Math.max(0, gesture) ** 4 : 0));
    pivot(shoulder, at.shoulder, reach);
    batch.setMatrixAt(slot.silhouetteInstanceId + 5 + i, frame.multiplyMatrices(body, shoulder));
    const bend = 0.64 * Math.max(0, side * lift);
    pivot(hip, at.hip, -amplitude * side * swing - 0.54 * bend);
    pivot(knee, at.knee, bend);
    frame.multiplyMatrices(body, hip);
    batch.setMatrixAt(slot.silhouetteInstanceId + 2 + 2 * i, frame);
    batch.setMatrixAt(slot.silhouetteInstanceId + 1 + 2 * i, frame.multiply(knee));
  }
}
