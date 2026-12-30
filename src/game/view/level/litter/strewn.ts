/** Everything small that lies on the floor of a level: loose parts that stay, and scraps the wind moves. */
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../../sim/world/sim';
import type { ViewContext } from '../../types';
import { createLitter } from '../air/litter';
import type { AirPart } from '../air/shafts';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { TilesetId } from '../tilesets';
import { TIER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { createFloorLitter } from './index';

export function createStrewn(
  ctx: ViewContext,
  sim: Sim,
  uniforms: LevelUniforms,
  tileset: TilesetId,
  palette: ZonePalette,
): AirPart[] {
  const tier = TIER[ctx.quality.tier];
  const scraps = createLitter(sim.level, tier.litter, uniforms, palette);
  const parts = createFloorLitter(sim, tileset, palette, tier.looseParts);
  if (!parts) return [scraps];
  const mesh = new THREE.Group();
  mesh.name = 'floor-litter';
  mesh.matrixAutoUpdate = false;
  mesh.add(...parts.meshes);
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  return [
    scraps,
    {
      mesh,
      update() {
        const { camera } = ctx;
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        parts.cull(
          frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth),
        );
      },
      dispose: () => parts.dispose(),
    },
  ];
}
