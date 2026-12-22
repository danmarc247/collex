/**
 * The two materials behind every effect of Sectors III to V: brushed metal for the hardware and
 * see-through energy for beams and shells. Energy covers what is behind it instead of adding to it,
 * so it stays visible on the white floors of Sector IV.
 */
import {
  abs,
  attribute,
  dot,
  float,
  max,
  min,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { ownPartPosition, partNodes } from './partBatch';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** `fx` value of kit parts that light up in the colour of their instance. */
export const LAMP = 1;

/** Shape of an energy part, stored in `aShape.w`. */
export const ENERGY = { shell: 0, tube: 1 } as const;

export function createHardwareMaterial(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = 'sector_hardware';
  const inst = partNodes();
  const paint = attribute('color', 'vec3') as unknown as V3;
  // x glow, y roughness, z metalness, w LAMP
  const surf = attribute('aSurf', 'vec4');
  // Streaks from the position, not from uv: WebGPU binds at most eight vertex buffers.
  const p = positionGeometry;
  const brush = mx_noise_float(vec3(p.x.add(p.z).mul(9), p.y.mul(120), p.z.mul(9)));
  const lamp = surf.w as unknown as F;
  m.positionNode = ownPartPosition();
  m.colorNode = mix(paint.mul(brush.mul(0.22).add(1)), inst.color.mul(0.25), lamp);
  m.roughnessNode = surf.y.add(brush.mul(0.12)).clamp(0.05, 1);
  m.metalnessNode = surf.z;
  m.emissiveNode = mix(paint, inst.color.mul(inst.glow), lamp).mul(surf.x);
  return m;
}

export function createEnergyMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'sector_energy';
  m.transparent = true;
  m.depthWrite = false;
  const inst = partNodes();
  const shape = attribute('aShape', 'vec4');
  const facing = abs(dot(normalView, positionViewDirection)) as F;
  // Shell: thin glass with fine seams between its facets; whoever is inside stays visible.
  const seam = float(1).sub(
    smoothstep(0.008, 0.032, min(min(shape.x, shape.y), shape.z) as unknown as F),
  ) as F;
  const rim = float(1).sub(facing).pow(2) as F;
  const shell = max(seam.mul(0.75), rim.mul(0.45).add(0.05)) as F;
  // Tube: a dense core inside a softer mantle.
  const core = smoothstep(0.55, 0.9, facing) as F;
  const tube = core.mul(0.7).add(smoothstep(0, 0.5, facing).mul(0.3)) as F;
  const isTube = shape.w as unknown as F;
  const middle = mix(inst.color, vec3(inst.core.add(1).mul(0.5)), abs(inst.core)) as unknown as V3;
  m.positionNode = ownPartPosition();
  m.colorNode = mix(inst.color, middle, mix(seam.mul(0.35), core, isTube)).mul(inst.glow);
  m.opacityNode = mix(shell, tube, isTube).mul(inst.alpha);
  return m;
}
