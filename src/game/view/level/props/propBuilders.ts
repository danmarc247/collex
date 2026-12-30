/** Blender assemblies in metres, pivot at ground centre, facing +z. */
import * as THREE from 'three/webgpu';
import type { PropKind } from '../../../../sim/level';
import { castModel } from '../../actors/foundry';
import { DETAIL, FX } from '../kit/partKit';

/** Prop colours (sRGB). */
export const C = {
  steel: 0x4a5058,
  darkSteel: 0x24282d,
  rust: 0x6b3a22,
  rubber: 0x0e0f11,
  olive: 0x3b4233,
  dumpster: 0x2c4a3e,
  blueBarrel: 0x2a4a6a,
  redBarrel: 0x8a1a22,
  hazardWhite: 0xd8d4c8,
  hazardYellow: 0xd9a21b,
  plywood: 0x9a7648,
  plywoodDark: 0x6a4f30,
  paintedConcrete: 0x5a5c5e,
  plastic: 0x1c1e22,
  cream: 0xb8b0a0,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  amber: 0xffb347,
  uv: 0x7a3cff,
  ochre: 0xc8922a,
  screen: 0x4fe8d8,
  red: 0xff2020,
  concrete: 0x55575a,
  glass: 0x18242c,
  canvas: 0x5d5a48,
} as const;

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
