/** Shared Blender body and light pass. Preserve the two batched vertex layouts. */

import * as THREE from 'three/webgpu';
import type { HubCrewId } from '../../../../sim/npc/crewCast';
import { volume } from '../../atmosphere';
import { castModel } from '../foundry';
export function createPrimitiveTemplates() {
  return {
    beaconStem: volume('stem').scale(0.11, 0.11, 0.11),
    beaconDot: volume('stop').scale(0.06, 0.06, 0.06),
    beaconHalo: volume('nimbus').scale(0.21, 0.21, 0.21),
  };
}
export function crewGeometry(id: HubCrewId, lit: boolean) {
  const g = castModel(lit ? `${id}_light` : id);
  const c = g.getAttribute('color'),
    p = g.getAttribute('pbr');
  const pbr = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  const em = lit ? new THREE.BufferAttribute(new Float32Array(p.count * 3), 3) : null;
  for (let i = 0; i < p.count; i++) {
    pbr.setXY(i, p.getX(i), p.getY(i));
    const gain = p.getW(i);
    em?.setXYZ(i, c.getX(i) * gain, c.getY(i) * gain, c.getZ(i) * gain);
  }
  if (em) g.setAttribute('emissive', em);
  g.setAttribute('pbr', pbr);
  g.deleteAttribute('flag');
  g.deleteAttribute('glow');
  g.computeBoundingBox();
  return g;
}
