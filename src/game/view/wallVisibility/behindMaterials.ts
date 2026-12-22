/**
 * Materials for `?walls=outline`. They draw only where something nearer covers them
 * (GreaterDepth), as the canister warning does. All of them are drawn right after the walls and
 * before everything else, so only walls count as cover: no tint through props, floor or the body itself.
 */
import { color, dot, float, mix, normalView, positionViewDirection } from 'three/tsl';
import * as THREE from 'three/webgpu';

export const DRAW_ORDER = { walls: -20, behind: -19 } as const;

/** Light tints for black walls, dark ones for the white Sector IV. */
export const BEHIND_TINT = {
  dark: { player: 0x37e6ff, enemy: 0xff4a2a },
  white: { player: 0x0b3a4a, enemy: 0x8a1420 },
} as const;

function afterWalls(m: THREE.NodeMaterial): void {
  m.depthFunc = THREE.GreaterDepth;
  m.depthWrite = false;
  // Not `transparent`: those are sorted behind all solid things. Custom blending mixes all the same.
  m.transparent = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
}

/** Flat figure with a brighter rim. Solid, so overlapping parts do not add up. */
export function createFigureBehind(hex: number, onWhite: boolean): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'behind-wall-figure';
  const rim = float(1).sub(dot(normalView, positionViewDirection).abs()).pow(1.5);
  const c = color(hex);
  m.colorNode = onWhite ? mix(c.mul(1.6).add(0.25), c, rim) : c.mul(rim.mul(0.75).add(0.22));
  m.depthFunc = THREE.GreaterDepth;
  m.depthWrite = false;
  return m;
}

/** The same marker, fainter. `only` limits it to a part of a shared batch (attack markers). */
export function createMarkerBehind(
  source: THREE.NodeMaterial,
  only: THREE.Node<'float'>,
): THREE.NodeMaterial {
  const m = source.clone() as THREE.NodeMaterial;
  m.name = `${source.name}_behind`;
  afterWalls(m);
  const base = source.opacityNode as THREE.Node<'float'> | null;
  m.opacityNode = (base ?? float(source.opacity)).mul(only).mul(BEHIND_MARKER);
  return m;
}

/** Share of a marker's strength that stays behind a wall. */
export const BEHIND_MARKER = 0.55;
