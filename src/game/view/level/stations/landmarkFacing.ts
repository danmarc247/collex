import { CAMERA } from '../../../camera';

/** Landmarks with a face: from behind or edge-on they are only a dark shape. */
const FACES = /\/(?:sodium_lamp_rack|biome_hub_projection_frame|biome_astrolabe_arch)\.glb$/;
/** Farthest that a face looks past the play camera. */
const ASIDE = Math.PI / 5;

/** Turn of a landmark. One with a face is never seen from behind by the play camera. */
export function landmarkTurn(glb: string, rotY: number): number {
  if (!FACES.test(glb)) return rotY;
  const off = Math.atan2(Math.sin(rotY - CAMERA.azimuth), Math.cos(rotY - CAMERA.azimuth));
  return CAMERA.azimuth + Math.min(ASIDE, Math.max(-ASIDE, off));
}
