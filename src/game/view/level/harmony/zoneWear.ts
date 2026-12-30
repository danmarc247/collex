/**
 * Wear in the colours of a Zone, from the scratch map that actors and props share. A dark Zone shows rubbed
 * metal and faded print. A white one shows grey scuffs, pencil-thin joints and ink. In both the foot of a thing
 * is dirty, so that it stands on the floor.
 */
import { float, mix, positionGeometry, smoothstep, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec3Node } from '../../../../engine/fx';
import { press } from '../../actors/patina';
import type { ZonePalette } from './zonePalettes';

const FOOT = {
  /** Metres above the floor where the dirt ends. */
  pale: 0.2,
  dark: 0.14,
  strength: { pale: 0.62, dark: 0.45 },
} as const;

/** @param strength of the rubbed metal in dark Zones. */
export function zoneWear(
  material: THREE.Material,
  scale: number,
  strength: number,
  palette?: ZonePalette,
): (paint: Vec3Node) => Vec3Node {
  const map = press(material, positionGeometry, scale);
  if (!map) return (paint) => paint;
  if (!palette) return (paint) => map.apply(paint, strength, true) as Vec3Node;

  const ink = uniform(new THREE.Vector3().setFromColor(new THREE.Color(palette.ink)));
  const kind = palette.pale ? 'pale' : 'dark';
  // The map answers for any paint as `paint * field + chips`; black and white bring out the two parts.
  const chips = map.apply(vec3(0), 1).r;
  const field = map.apply(vec3(1), 1).r.sub(chips);
  const ragged = positionGeometry.y.add(field.sub(0.7).mul(0.09));
  const foot = smoothstep(0, FOOT[kind], ragged).oneMinus().mul(FOOT.strength[kind]);
  if (!palette.pale) {
    return (paint) => mix(map.apply(paint, strength, true) as Vec3Node, ink, foot) as Vec3Node;
  }

  const print = map.apply(vec3(0), 1, true).r.sub(chips).mul(2.6).clamp(0, 1);
  const scuff = smoothstep(0.05, 0.19, chips).mul(0.3);
  return (paint) => {
    const chalk = paint.mul(mix(float(1), field.clamp(0.4, 1.08), 0.3));
    const marked = mix(mix(chalk, ink, scuff), ink, print.mul(0.7));
    return mix(marked, ink, foot) as Vec3Node;
  };
}
