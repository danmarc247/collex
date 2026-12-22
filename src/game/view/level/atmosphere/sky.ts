/**
 * Sky and fog driven by the active regional hex tileset (supports both pitch-black noir
 * and high-key alabaster white biomes).
 */

import * as THREE from 'three/webgpu';
import { BLOOM_GALLERY_COLOR_GRADING } from '../../../../sim/zones/opticZones';
import type { TilesetSpec } from '../tilesets';

export function applyAtmosphere(
  scene: THREE.Scene,
  environment: THREE.Texture | null,
  tileset?: TilesetSpec,
): () => void {
  const prev = {
    background: scene.background,
    fog: scene.fog,
    environment: scene.environment,
    environmentIntensity: scene.environmentIntensity,
  };
  const isWhite = Boolean(tileset?.whiteMode);
  // True pitch-black #000000 void in noir biomes (ref-77.jpg), zero grey fog washout.
  scene.background = new THREE.Color(isWhite ? (tileset?.bgColor ?? 0xf4f4f6) : 0x000000);
  const grade = tileset?.id === 'bloom_gallery' ? BLOOM_GALLERY_COLOR_GRADING : null;
  scene.fog = grade
    ? new THREE.FogExp2(grade.fogHex, grade.fogDensity)
    : isWhite
      ? new THREE.FogExp2(tileset?.fogColor ?? 0xf4f4f6, (tileset?.fogDensity ?? 0.012) * 0.65)
      : null;
  scene.environment = environment;
  scene.environmentIntensity = (isWhite ? 0.72 : 0.42) * (tileset?.ambientScale ?? 1);
  return () => {
    scene.background = prev.background;
    scene.fog = prev.fog;
    scene.environment = prev.environment;
    scene.environmentIntensity = prev.environmentIntensity;
  };
}
