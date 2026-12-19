/**
 * Precomputed Atmospheric Scattering Module (`@takram/three-atmosphere/webgpu`).
 *
 * Provides physically-based Rayleigh/Mie atmospheric scattering & solar lighting for
 * outdoor, high-key white (`white_void`, `schematic_vellum`), and Installment V Finale
 * biomes (`ref-71.jpg`) on WebGPU, with safe zero-crash fallback on `?forceWebGL=1`.
 */

import { AtmosphereContext, AtmosphereLight } from '@takram/three-atmosphere/webgpu';
import type * as THREE from 'three/webgpu';
import type { TilesetSpec } from '../tilesets';

export interface TakramAtmosphere {
  readonly active: boolean;
  update(sunElevationRad: number, sunAzimuthRad: number): void;
  dispose(): void;
}

export function createTakramAtmosphere(
  scene: THREE.Scene,
  camera: THREE.Camera,
  tileset: TilesetSpec,
  enabled: boolean,
): TakramAtmosphere {
  // Activate physical daylight/horizon scattering on high-key white & finale biomes.
  const shouldUse = enabled && (tileset.whiteMode || tileset.id === 'wet_room_finale');
  if (!shouldUse) {
    return { active: false, update() {}, dispose() {} };
  }

  let context: AtmosphereContext | null = null;
  let light: AtmosphereLight | null = null;
  try {
    context = new AtmosphereContext();
    context.camera = camera as unknown as AtmosphereContext['camera'];
    light = new AtmosphereLight(80, 'sun');
    light.intensity = tileset.whiteMode ? 1.4 : 1.8;
    light.position.set(24, 38, 18);
    scene.add(light as unknown as THREE.Object3D);
  } catch {
    context?.dispose();
    context = null;
    light = null;
  }

  return {
    active: context !== null,
    update(sunElevationRad, sunAzimuthRad) {
      if (!context || !light) return;
      const cosE = Math.cos(sunElevationRad);
      const sx = Math.cos(sunAzimuthRad) * cosE;
      const sy = Math.sin(sunElevationRad);
      const sz = Math.sin(sunAzimuthRad) * cosE;
      (context.sunDirectionECEF.value as THREE.Vector3).set(sx, sy, sz).normalize();
      light.position.set(sx * 45, Math.max(8, sy * 45), sz * 45);
    },
    dispose() {
      if (light) {
        (light as unknown as THREE.Object3D).removeFromParent();
        light.dispose();
      }
      context?.dispose();
    },
  };
}
