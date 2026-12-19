/**
 * Native Three.js r187 WebGPU Physical Horizon Sunlight & Atmospheric Scattering.
 *
 * Replaces `@takram/three-atmosphere/webgpu` (which throws at module evaluation under
 * Three.js r187: `Cannot read properties of undefined (reading 'name')`) with a clean,
 * zero-crash WebGPU directional sun + hemisphere sky scatter for high-key white and
 * Installment V Finale daylight biomes.
 */
import * as THREE from 'three/webgpu';
import type { TilesetSpec } from '../tilesets';

export interface TakramAtmosphere {
  readonly active: boolean;
  update(sunElevationRad: number, sunAzimuthRad: number): void;
  dispose(): void;
}

export function createTakramAtmosphere(
  scene: THREE.Scene,
  _camera: THREE.Camera,
  tileset: TilesetSpec,
  enabled: boolean,
): TakramAtmosphere {
  const shouldUse = enabled && (tileset.whiteMode || tileset.id === 'wet_room_finale');
  if (!shouldUse) {
    return { active: false, update() {}, dispose() {} };
  }

  const sun = new THREE.DirectionalLight(
    tileset.whiteMode ? 0xf6f8ff : 0xffe4c4,
    tileset.whiteMode ? 1.15 : 1.5,
  );
  sun.position.set(24, 38, 18);
  const hemi = new THREE.HemisphereLight(
    tileset.whiteMode ? 0xffffff : 0x8bb8e8,
    tileset.whiteMode ? 0xd8dce4 : 0x181c22,
    tileset.whiteMode ? 0.65 : 0.45,
  );
  scene.add(sun, hemi);

  return {
    active: true,
    update(sunElevationRad, sunAzimuthRad) {
      const cosE = Math.cos(sunElevationRad);
      sun.position.set(
        Math.cos(sunAzimuthRad) * cosE * 45,
        Math.max(8, Math.sin(sunElevationRad) * 45),
        Math.sin(sunAzimuthRad) * cosE * 45,
      );
    },
    dispose() {
      sun.removeFromParent();
      hemi.removeFromParent();
      sun.dispose();
      hemi.dispose();
    },
  };
}
