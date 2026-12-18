/**
 * Night sky and fog: background colour, exponential fog matched to it, and the neon environment.
 * `applyAtmosphere` returns a function restoring what the scene had before.
 */
import * as THREE from 'three/webgpu';
import { ATMOSPHERE } from '../tuning';

export function applyAtmosphere(scene: THREE.Scene, environment: THREE.Texture | null): () => void {
  const prev = {
    background: scene.background,
    fog: scene.fog,
    environment: scene.environment,
    environmentIntensity: scene.environmentIntensity,
  };
  scene.background = new THREE.Color(ATMOSPHERE.background);
  scene.fog = new THREE.FogExp2(ATMOSPHERE.fogColor, ATMOSPHERE.fogDensity);
  scene.environment = environment;
  scene.environmentIntensity = ATMOSPHERE.environmentIntensity;
  return () => {
    scene.background = prev.background;
    scene.fog = prev.fog;
    scene.environment = prev.environment;
    scene.environmentIntensity = prev.environmentIntensity;
  };
}
