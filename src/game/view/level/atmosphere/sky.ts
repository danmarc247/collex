/**
 * Sky and fog driven by the active regional hex tileset (supports both pitch-black noir
 * and high-key alabaster white biomes).
 */
import * as THREE from 'three/webgpu';
import type { TilesetSpec } from '../tilesets';
import { ATMOSPHERE } from '../tuning';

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
  scene.background = new THREE.Color(tileset?.bgColor ?? ATMOSPHERE.background);
  scene.fog = new THREE.FogExp2(
    tileset?.fogColor ?? ATMOSPHERE.fogColor,
    tileset?.fogDensity ?? ATMOSPHERE.fogDensity,
  );
  scene.environment = environment;
  scene.environmentIntensity = ATMOSPHERE.environmentIntensity * (tileset?.ambientScale ?? 1);
  return () => {
    scene.background = prev.background;
    scene.fog = prev.fog;
    scene.environment = prev.environment;
    scene.environmentIntensity = prev.environmentIntensity;
  };
}
