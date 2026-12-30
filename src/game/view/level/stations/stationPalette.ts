/**
 * The colours of a Sector on the stations and the people of its outpost. All outposts share the same models;
 * Outpost-04 shows them as they are in the files.
 */
import {
  attribute,
  clamp,
  color,
  float,
  luminance,
  max,
  min,
  mix,
  select,
  smoothstep,
  step,
  texture,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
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
    jacket: 0x4a2408,
    visor: 0xffb347,
  },
  hub_gallery: {
    tint: [2.2, 1.85, 2.8],
    grey: 0.7,
    lamp: 0xb088ff,
    alert: 0x18e0d0,
    jacket: 0x24123f,
    visor: 0xb088ff,
  },
  // The room is white: the models are pale stone and nickel, a step darker than the walls.
  hub_bleach: {
    tint: [2.3, 2.35, 2.45],
    grey: 0.9,
    chalk: 0.42,
    lamp: 0x1888b8,
    alert: 0xd41c34,
    jacket: 0x5e1018,
    visor: 0x1888b8,
  },
  hub_collapse: {
    tint: [2.4, 2.3, 2.4],
    grey: 0.9,
    lamp: 0xf0f0f2,
    alert: 0xff2442,
    jacket: 0x34363c,
    visor: 0xff2442,
  },
};

/** Set on operators: 0 for cloth, skin and metal, 1 for what comes from the picture of the screens. */
export const SCREEN_PART = 'aScreen';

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

/**
 * One surface for a whole operator, where the file has two: `cloth` for the figure and `screens` for what it
 * holds. The pictures belong to them.
 */
export function createOperatorMaterial(
  cloth: THREE.MeshStandardNodeMaterial,
  screens: THREE.MeshStandardNodeMaterial,
  palette: StationPalette | undefined,
): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 1 });
  material.name = `${cloth.name}-one`;
  const screen = attribute<'float'>(SCREEN_PART, 'float');
  let worn: THREE.Node<'vec3'> = vec3(texture(mapOf(cloth.map, 'cloth')).rgb);
  let shown: THREE.Node<'vec3'> = vec3(texture(mapOf(screens.map, 'screens')).rgb);
  let lit: THREE.Node<'vec3'> = vec3(texture(mapOf(screens.emissiveMap, 'light')).rgb);
  if (palette) {
    // Only the dark cloth takes the colour: skin, straps and metal keep theirs.
    const dark = float(1).sub(smoothstep(0.012, 0.05, luminance(worn)));
    worn = vec3(mix(worn, color(palette.jacket).mul(luminance(worn).mul(30).add(0.55)), dark));
    const visor = color(palette.visor);
    const recolour = (c: THREE.Node<'vec3'>) => {
      const top = peakOf(c);
      const coloured = step(0.25, top.sub(min(c.r, min(c.g, c.b))).div(max(top, 0.001)));
      return vec3(mix(c, visor.mul(top), coloured));
    };
    shown = recolour(shown);
    lit = recolour(lit);
  }
  material.colorNode = mix(worn, shown, screen);
  const clothRough = texture(mapOf(cloth.roughnessMap, 'cloth roughness'));
  const screenRough = texture(mapOf(screens.roughnessMap, 'screen roughness'));
  material.roughnessNode = mix(clothRough.g, screenRough.g, screen);
  material.metalnessNode = mix(clothRough.b, screenRough.b, screen);
  material.emissiveNode = lit.mul(screen).mul(screens.emissiveIntensity);
  return material;
}
