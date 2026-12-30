/** Blender assemblies in metres, pivot at ground centre, facing +z. */
import * as THREE from 'three/webgpu';
import type { PropKind } from '../../../../sim/level';
import { castModel } from '../../actors/foundry';
import { DETAIL, FX } from '../kit/partKit';

/** Builds the merged geometry of one prop kind. */
export function buildPropGeometry(kind: PropKind, variant = 0, compact = false): THREE.BufferGeometry {
  return castKit(
    (compact ? 'economy_' : '') + kind + variant,
    kind === 'camera_post' ? FX.BLINK : kind === 'telescreen' ? FX.SCREEN : FX.NONE,
    kind === 'plywood_flat' || kind === 'cable_spool',
  );
}

/** Match the kit shader's attribute layout so static pieces can be merged in a single draw. */
export function castKit(name: string, effect: number, wood = false): THREE.BufferGeometry {
  const geo = castModel(name);
  const flag = geo.getAttribute('flag');
  const uv = geo.getAttribute('uv');
  const pos = geo.getAttribute('position');
  const surf = geo.getAttribute('pbr');
  const material = new Float32Array(surf.count);
  for (let i = 0; i < surf.count; i++) {
    const glow = surf.getW(i),
      rough = surf.getX(i),
      metal = surf.getY(i);
    const flame = flag.getX(i) === 4;
    if (flame) uv.setX(i, Math.hypot(pos.getX(i), pos.getZ(i)) * Math.sign(pos.getX(i)));
    surf.setXYZW(i, glow, rough, metal, flame ? FX.FLAME : glow ? effect : FX.NONE);
    material[i] = glow
      ? DETAIL.NONE
      : wood && metal < 0.1
        ? DETAIL.PLYWOOD
        : metal > 0.35
          ? DETAIL.RUST
          : DETAIL.PLASTIC;
  }
  geo.setAttribute('aSurf', surf);
  geo.setAttribute('aMat', new THREE.BufferAttribute(material, 1));
  for (const key of ['pbr', 'glow', 'flag']) geo.deleteAttribute(key);
  return geo;
}
