import * as THREE from 'three/webgpu';
import { legCuts } from '../foundry';
import type { HubNpcRuntimeSlot } from './types';

/** The portrait mesh stays intact. Only the batched view needs an independent transform per limb. */
export function addWalkingMesh(batch: THREE.BatchedMesh, id: string, geo: THREE.BufferGeometry) {
  const [a, b, c, d] = legCuts(id);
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
  return [piece(d, geo.getAttribute('position').count), piece(0, a), piece(a, b), piece(b, c), piece(c, d)];
}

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
    const bend = 0.64 * Math.max(0, side * lift);
    pivot(hip, 0.856, -amplitude * side * swing - 0.54 * bend);
    pivot(knee, 0.465, bend);
    frame.multiplyMatrices(body, hip);
    batch.setMatrixAt(slot.silhouetteInstanceId + 2 + 2 * i, frame);
    batch.setMatrixAt(slot.silhouetteInstanceId + 1 + 2 * i, frame.multiply(knee));
  }
}
