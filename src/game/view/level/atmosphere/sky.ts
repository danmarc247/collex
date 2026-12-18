/**
 * Night sky and fog: background colour, a node fog (distance + low height fog, night blue,
 * slightly lighter with height) and the neon environment.
 *
 * `scene.fog` keeps a plain FogExp2 (other code may read it); `scene.fogNode` overrides it for
 * node materials. `applyAtmosphere` returns a function restoring what the scene had before.
 */
import { color, densityFogFactor, float, fog, mix, positionView, positionWorld, smoothstep } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ATMOSPHERE } from '../tuning';

/** Combined fog node: exp2 distance fog, plus a thin layer of extra fog hugging the floor. */
export function createFogNode() {
  const viewZ = positionView.z.negate();
  const dist = densityFogFactor(float(ATMOSPHERE.fogDensity));
  const low = smoothstep(float(ATMOSPHERE.heightFogTop), float(0), positionWorld.y);
  const height = viewZ.mul(ATMOSPHERE.heightFogDensity).mul(low).negate().exp().oneMinus();
  const factor = float(1).sub(dist.oneMinus().mul(height.oneMinus()));
  const tint = mix(
    color(ATMOSPHERE.fogColor),
    color(ATMOSPHERE.fogHighColor),
    smoothstep(0, 4, positionWorld.y),
  );
  return fog(tint, factor);
}

export function applyAtmosphere(scene: THREE.Scene, environment: THREE.Texture | null): () => void {
  const prev = {
    background: scene.background,
    fog: scene.fog,
    fogNode: scene.fogNode,
    environment: scene.environment,
    environmentIntensity: scene.environmentIntensity,
  };
  scene.background = new THREE.Color(ATMOSPHERE.background);
  scene.fog = new THREE.FogExp2(ATMOSPHERE.fogColor, ATMOSPHERE.fogDensity);
  scene.fogNode = createFogNode();
  scene.environment = environment;
  scene.environmentIntensity = ATMOSPHERE.environmentIntensity;
  return () => {
    scene.background = prev.background;
    scene.fog = prev.fog;
    scene.fogNode = prev.fogNode;
    scene.environment = prev.environment;
    scene.environmentIntensity = prev.environmentIntensity;
  };
}
