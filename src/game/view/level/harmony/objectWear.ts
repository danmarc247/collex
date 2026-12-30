/**
 * The wear that every object shares: chipped paint, grime that ran down, scratches and print. One sheet for the
 * whole game (scripts/object-wear.mjs) without any colour; bare metal, dirt and ink come from the palette of the
 * Zone. A model says in its uvs what is printed on it, so a new object costs no new picture.
 */
import { float, mix, smoothstep, step, texture, uniform, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import type { ZonePalette } from './zonePalettes';

export const WEAR_FILE = 'assets/field/wear.webp';

/**
 * Prints in the uvs of a model, written by scripts/blender/print_marks.py. Plain surfaces keep their metres. A printed face
 * lies in square (print, size) of a grid that starts far away, with its middle on the middle of the square.
 */
export const PRINT = {
  from: 16,
  square: 8,
  /** Prints per row of the sheet, and all of them. */
  row: 4,
  count: 16,
  /** Edge of a print in metres per step of size. */
  smallest: 0.16,
  growth: 1.38,
} as const;

const LOOK = {
  /** Repeats per metre. Not a multiple of the grain, or both would repeat together. */
  repeats: 0.83,
  /** Share of bare metal inside a chip, and how much paler the paint is at its rim. */
  chip: { dark: 0.72, pale: 0.4, rim: 0.42 },
  grime: { dark: 0.5, pale: 0.34 },
  scratch: { dark: 0.5, pale: 0.35 },
  print: { dark: 0.72, pale: 0.8 },
} as const;

let sheet: THREE.DataTexture | null = null;

/** Four grey pictures, two by two, as the channels of one texture. */
export function channelsOf(sheet_: Uint8ClampedArray, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (let k = 0; k < 4; k++) {
        const from = ((k >> 1) * size + y) * size * 2 + (k & 1) * size + x;
        out[(y * size + x) * 4 + k] = sheet_[from * 4] as number;
      }
  return out;
}

export async function readWear(): Promise<void> {
  const response = await fetch(`${import.meta.env.BASE_URL}${WEAR_FILE}`);
  if (!response.ok) throw new Error(`${WEAR_FILE}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const size = image.width / 2;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('no canvas for the wear of objects');
  pen.drawImage(image, 0, 0);
  image.close();
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const map = new THREE.DataTexture(channelsOf(data, size), size, size);
  map.name = 'object-wear';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  sheet = map;
}

const colour = (hex: number) => uniform(new THREE.Vector3().setFromColor(new THREE.Color(hex)));

/** 1 where the print of this face has ink. */
function printOn(map: THREE.Texture, metres: Vec2Node): FloatNode {
  const { from, square, row, smallest, growth } = PRINT;
  const cell = metres.sub(vec2(from, 0)).div(square).floor();
  const edge = float(growth).pow(cell.y).mul(smallest);
  // From -0.5 to 0.5 across the print, upright.
  const at = metres.sub(vec2(from, 0)).sub(cell.add(0.5).mul(square)).div(edge);
  const inside = step(at.x.abs(), 0.48).mul(step(at.y.abs(), 0.48)).mul(step(from, metres.x));
  const place = vec2(cell.x.mod(row), cell.x.div(row).floor());
  const spot = place.add(vec2(at.x, at.y.negate()).clamp(-0.49, 0.49).add(0.5)).div(row);
  return texture(map, spot).a.mul(inside) as unknown as FloatNode;
}

export interface ObjectWear {
  readonly chips: FloatNode;
  readonly grime: FloatNode;
  /** The paint with print, dirt, scratches and chips on it. */
  paint(plain: Vec3Node): Vec3Node;
}

/** `metres`: uvs in metres. Null until the sheet is there. */
export function objectWear(metres: Vec2Node, palette: ZonePalette): ObjectWear | null {
  if (!sheet) return null;
  const kind = palette.pale ? 'pale' : 'dark';
  const tile = texture(sheet, metres.mul(LOOK.repeats));
  const chips = tile.r as unknown as FloatNode;
  const grime = tile.g as unknown as FloatNode;
  const mark = printOn(sheet, metres);
  const [metal, ink] = [colour(palette.metal), colour(palette.ink)];
  const core = smoothstep(0.55, 0.8, chips).mul(LOOK.chip[kind]);
  // A thin pale line where the paint has lifted, all round the bare spot.
  const rim = smoothstep(0.18, 0.42, chips)
    .mul(smoothstep(0.5, 0.74, chips).oneMinus())
    .mul(LOOK.chip.rim);
  const bare = palette.pale ? mix(metal, ink, 0.45) : metal.mul(0.62);
  return {
    chips,
    grime,
    paint(plain) {
      const printed = mix(plain, palette.pale ? ink : metal, mark.mul(LOOK.print[kind]));
      const lifted = printed.mul(rim.mul(palette.pale ? -0.4 : 1).add(1));
      const scratched = mix(lifted, bare, tile.b.mul(LOOK.scratch[kind]));
      const chipped = mix(scratched, bare, core);
      return mix(chipped, ink, grime.mul(LOOK.grime[kind])) as unknown as Vec3Node;
    },
  };
}

/** For surfaces that only take the paint: the kit of stations, devices and street gear. */
export function wornPaint(metres: Vec2Node, palette?: ZonePalette): (plain: Vec3Node) => Vec3Node {
  const wear = palette ? objectWear(metres, palette) : null;
  return wear ? (plain) => wear.paint(plain) : (plain) => plain;
}
