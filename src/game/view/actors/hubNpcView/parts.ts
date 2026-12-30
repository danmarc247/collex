/** Shapes of the beacon and of a whole person. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type * as THREE from 'three/webgpu';
import type { HubCrewId } from '../../../../sim/npc/crewCast';
import { volume } from '../../atmosphere';
import { withContour } from '../../ink/edges';
import { contoursOn } from '../../ink/look';
import { PIECE } from '../pieceSurface';
import { crewBody } from './crewBodies';

export function createPrimitiveTemplates() {
  return {
    beaconStem: volume('stem').scale(0.11, 0.11, 0.11),
    beaconDot: volume('stop').scale(0.06, 0.06, 0.06),
    beaconHalo: volume('nimbus').scale(0.21, 0.21, 0.21),
  };
}

/** One person in one piece, for a figure that stands still. */
export function crewGeometry(id: HubCrewId): THREE.BufferGeometry {
  const whole = mergeGeometries([...crewBody(id).pieces], false);
  const light = whole.getAttribute(PIECE.finish);
  if (contoursOn()) withContour(whole, { skip: (i) => light.getZ(i) > 0 });
  whole.computeBoundingBox();
  whole.computeBoundingSphere();
  return whole;
}
