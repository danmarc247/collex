/**
 * The colours of a Sector on the stations and the people of its outpost. All outposts share the same models;
 * Outpost-04 shows them as they are in the files.
 */
import { clamp, color, float, luminance, max, min, mix, select, texture, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { TilesetId } from '../tilesets';

export interface StationPalette {
  /** Multiplies the surfaces; above 1 it lightens them. */
  readonly tint: readonly [number, number, number];
  /** Share of colour taken out of the surfaces, so that rust and olive fit in. */
  readonly grey: number;
  /** Share of chalk over the surfaces: it closes the dark, blotchy parts of the picture. */
  readonly chalk?: number;
  /** Lamps and screens, and the warning lamps. */
  readonly lamp: number;
  readonly alert: number;
  /** Coats of the staff, and what glows on them. */
  readonly jacket: number;
  readonly visor: number;
}

export const STATION_PALETTES: Partial<Record<TilesetId, StationPalette>> = {
  hub_foundry: {
    tint: [2.1, 1.6, 1.1],
    grey: 0.25,
    lamp: 0xffa030,
    alert: 0x18e0d0,
    jacket: 0x6b4a30,
    visor: 0xffb347,
  },
  hub_gallery: {
    tint: [2.2, 1.85, 2.8],
    grey: 0.7,
    lamp: 0xb088ff,
    alert: 0x18e0d0,
    jacket: 0x4a3f66,
    visor: 0xb088ff,
  },
  // The room is white: the models are pale stone and nickel, a step darker than the walls.
  hub_bleach: {
    tint: [2.3, 2.35, 2.45],
    grey: 0.9,
    chalk: 0.42,
    lamp: 0x1888b8,
    alert: 0xd41c34,
    jacket: 0x56626f,
    visor: 0x1888b8,
  },
  hub_collapse: {
    tint: [2.4, 2.3, 2.4],
    grey: 0.9,
    lamp: 0xf0f0f2,
    alert: 0xff2442,
    jacket: 0x4f5158,
    visor: 0xff2442,
  },
};

const peakOf = (c: THREE.Node<'vec3'>) => max(c.r, max(c.g, c.b));

function mapOf(map: THREE.Texture | null, what: string): THREE.Texture {
  if (!map) throw new Error(`The model has no ${what}`);
  return map;
}

/** The surface of all stations of an outpost. The pictures belong to `source`. */
export function createStationMaterial(
  source: THREE.MeshStandardNodeMaterial,
  palette: StationPalette | undefined,
): THREE.MeshStandardNodeMaterial {
  const material = source.clone();
  if (!palette) return material;
  const surface = vec3(texture(mapOf(source.map, 'surface')).rgb);
  const lit = vec3(texture(mapOf(source.emissiveMap, 'lamps')).rgb);
  const glow = peakOf(lit);
  // The file has amber lamps, a teal screen and red warning lamps.
  const colour = select(lit.g.greaterThan(lit.r.mul(0.3)), color(palette.lamp), color(palette.alert));
  const plain = mix(surface, vec3(luminance(surface)), palette.grey).mul(vec3(...palette.tint));
  const body = palette.chalk ? mix(plain, vec3(0.6, 0.61, 0.64), palette.chalk) : plain;
  material.colorNode = min(body, vec3(0.9)).mul(float(1).sub(clamp(glow.mul(2), 0, 1)));
  material.emissiveNode = colour.mul(glow).mul(source.emissiveIntensity * 2.6);
  return material;
}
