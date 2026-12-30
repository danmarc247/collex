/**
 * Wear in the colours of a Zone, from the scratch map that actors and props share. A dark Zone shows rubbed
 * edges and faded print in its own metal. A white one shows grey scuffs, pencil-thin joints and ink. In both
 * dirt climbs from the foot of a thing, so that it stands on the floor.
 */
import { float, mix, positionGeometry, smoothstep, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec3Node } from '../../../../engine/fx';
import { press } from '../../actors/patina';
import type { ZonePalette } from './zonePalettes';

const FOOT = {
  /** Metres above the floor where the dirt ends: a dense seam, and a thin film above it. */
  pale: { seam: 0.13, film: 0.3 },
  dark: { seam: 0.12, film: 0.42 },
  strength: { pale: 0.62, dark: 0.55 },
  /** Share of the film in it, and metres by which the map tears its edge. */
  thin: 0.5,
  torn: { seam: 0.09, film: 0.3 },
} as const;

/** Brightness of the wear in a dark Zone, as a share of its metal. */
const TONE = { rubbed: 0.66, print: 0.95 } as const;
/** What the scratch map puts into its own rubbed metal and print, red channel. */
const MAP = { rubbed: 0.21, print: 0.56 } as const;

/** The metal of a Zone, and the two tones of wear made from it. */
export function wearTones(palette: ZonePalette) {
  const metal = new THREE.Color(palette.metal);
  return {
    metal,
    rubbed: metal.clone().multiplyScalar(TONE.rubbed),
    print: metal.clone().multiplyScalar(TONE.print),
  };
}

const vectorOf = (c: THREE.Color) => uniform(new THREE.Vector3().setFromColor(c));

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

  const ink = vectorOf(new THREE.Color(palette.ink));
  const kind = palette.pale ? 'pale' : 'dark';
  // The map answers for any paint as `paint * field + chips`; black and white bring out the two parts.
  const chips = map.apply(vec3(0), 1).r;
  const field = map.apply(vec3(1), 1).r.sub(chips);
  const climb = (most: number, torn: number) =>
    smoothstep(0, most, positionGeometry.y.add(field.sub(0.7).mul(torn))).oneMinus();
  const foot = climb(FOOT[kind].seam, FOOT.torn.seam)
    .max(climb(FOOT[kind].film, FOOT.torn.film).mul(FOOT.thin))
    .mul(FOOT.strength[kind]);
  const faded = map.apply(vec3(0), 1, true).r;
  if (!palette.pale) {
    const tones = wearTones(palette);
    const bare = vectorOf(tones.rubbed).mul(chips.div(MAP.rubbed));
    const print = faded.sub(chips).div(float(MAP.print).sub(chips)).clamp(0, 1);
    return (paint) => {
      const worn = mix(paint.mul(field).add(bare), vectorOf(tones.print), print);
      return mix(mix(paint, worn, strength), ink, foot) as unknown as Vec3Node;
    };
  }

  const print = faded.sub(chips).mul(2.6).clamp(0, 1);
  const scuff = smoothstep(0.05, 0.19, chips).mul(0.3);
  return (paint) => {
    const chalk = paint.mul(mix(float(1), field.clamp(0.4, 1.08), 0.3));
    const marked = mix(mix(chalk, ink, scuff), ink, print.mul(0.7));
    return mix(marked, ink, foot) as Vec3Node;
  };
}
