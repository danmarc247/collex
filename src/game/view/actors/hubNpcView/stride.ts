import * as THREE from 'three/webgpu';
import { limbCuts } from '../foundry';
import type { HubNpcRuntimeSlot } from './types';

/** The portrait mesh stays intact. Only the batched view needs an independent transform per limb. */
export function addWalkingMesh(batch: THREE.BatchedMesh, id: string, geo: THREE.BufferGeometry) {
  const [a, b, c, d, e, f] = limbCuts(id);
  const piece = (start: number, end: number) => {
    const part = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geo.attributes)) {
      const n = attr.itemSize;
      part.setAttribute(
        name,
        new THREE.BufferAttribute(attr.array.subarray(n * start, n * end), n, attr.normalized),
      );
    }
    const key = batch.addGeometry(part);
    part.dispose();
    return key;
  };
  return [
    piece(f, geo.getAttribute('position').count),
    piece(0, a),
    piece(a, b),
    piece(b, c),
    piece(c, d),
    piece(d, e),
    piece(e, f),
  ];
}

export const CREW_PIECES = 7;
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
    pivot(shoulder, 1.35, reach);
    batch.setMatrixAt(slot.silhouetteInstanceId + 5 + i, frame.multiplyMatrices(body, shoulder));
    const bend = 0.64 * Math.max(0, side * lift);
    pivot(hip, 0.856, -amplitude * side * swing - 0.54 * bend);
    pivot(knee, 0.465, bend);
    frame.multiplyMatrices(body, hip);
    batch.setMatrixAt(slot.silhouetteInstanceId + 2 + 2 * i, frame);
    batch.setMatrixAt(slot.silhouetteInstanceId + 1 + 2 * i, frame.multiply(knee));
  }
}
