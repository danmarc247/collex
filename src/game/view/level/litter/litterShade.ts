/**
 * What holds the litter to the floor: a tight dark spot under every part, and dust under every heap. Without it
 * the parts seem to float. One draw call for a whole level; nothing in it ever changes.
 */
import { attribute, length, mix, mx_noise_float, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { ZonePalette } from '../harmony/zonePalettes';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { partSize } from './parts';
import type { LitterPiece, Smudge } from './placeLitter';

/** Metres above the floor. Above its relief, below the ground contact of the furniture. */
export const SHADE_HEIGHT = 0.012;
/** Metres the soft edge reaches beyond a part. */
const EDGE = 0.045;
/** The key light comes from the upper left, so the shade lies a little to the lower right. */
const SHIFT = { x: 0.012, z: 0.008 } as const;
const STRENGTH = { dark: 0.72, pale: 0.36 } as const;
const DUST = { dark: 0.6, pale: 0.34 } as const;

export interface LitterShade {
  readonly mesh: THREE.Mesh;
  dispose(): void;
}

export function createLitterShade(
  pieces: readonly LitterPiece[],
  smudges: readonly Smudge[],
  palette: ZonePalette,
): LitterShade {
  const batch = new QuadBatch(pieces.length + smudges.length, [
    { name: 'aSpot', size: 4 },
    { name: 'aHalf', size: 3 },
  ]);
  // Dust first: quads of one mesh are drawn in their order.
  smudges.forEach((s, i) => {
    batch.set('aSpot', i, s.x, s.z, Math.cos(s.yaw), Math.sin(s.yaw));
    batch.set('aHalf', i, s.halfX, s.halfZ, 1);
  });
  pieces.forEach((p, k) => {
    const i = smudges.length + k;
    const { halfX, halfZ } = partSize(p.part);
    batch.set('aSpot', i, p.x + SHIFT.x, p.z + SHIFT.z, Math.cos(p.yaw), Math.sin(p.yaw));
    batch.set('aHalf', i, halfX * p.scale + EDGE, halfZ * p.scale + EDGE, 0);
  });

  const spot = attribute<'vec4'>('aSpot', 'vec4');
  const half = attribute<'vec3'>('aHalf', 'vec3');
  const corner = cornerAttr();
  const unit = vec2(corner.x.mul(2), corner.y.mul(2).sub(1));
  const at = unit.mul(half.xy);
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    // The corners of a quad batch run clockwise seen from above.
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  material.name = 'litter-shade';
  material.positionNode = vec3(
    spot.x.add(at.x.mul(spot.z)).add(at.y.mul(spot.w)),
    SHADE_HEIGHT,
    spot.y.add(at.y.mul(spot.z)).sub(at.x.mul(spot.w)),
  );
  const local = unit.toVarying();
  const dust = half.z.toVarying();
  const d = length(local);
  const grain = mx_noise_float(vec3(local.mul(vec2(7, 5)), spot.x.toVarying()));
  const swept = smoothstep(1, 0.25, d.add(grain.mul(0.35))).mul(grain.mul(0.5).add(0.75));
  const under = smoothstep(1, 0.3, d);
  const floor = palette.pale ? 'pale' : 'dark';
  material.colorNode = uniform(new THREE.Color(palette.ink));
  material.opacityNode = mix(under.mul(STRENGTH[floor]), swept.mul(DUST[floor]), dust).clamp(0, 1);
  const mesh = quadMesh(batch, material, 'litter-shade');
  // Under attack marks and light pools, which are drawn in the same pass.
  mesh.renderOrder = -1;
  return {
    mesh,
    dispose() {
      batch.dispose();
      material.dispose();
    },
  };
}
