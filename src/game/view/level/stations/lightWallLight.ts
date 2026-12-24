/** The light of the light walls as plain numbers. The shader gets the results as uniforms. */
import { LIGHT, type LightWallEntry, type LightWallFlicker, type LightWallKind } from './lightWallTuning';

type Rgb = readonly [number, number, number];

const linear = (byte: number): number => {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luma = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Linear tint of luminance 1, so that the brightness in the table is the luminance on the screen. */
export function evenTint(hex: number): Rgb {
  const c: Rgb = [linear((hex >> 16) & 255), linear((hex >> 8) & 255), linear(hex & 255)];
  const l = luma(c) || 1;
  return [c[0] / l, c[1] / l, c[2] / l];
}

/** Light of one mural pixel (linear): half its own colour, half the tint. The shader does the same. */
export function lightOf(mural: Rgb, entry: Pick<LightWallEntry, 'tint' | 'brightness'>): Rgb {
  const tint = evenTint(entry.tint);
  const l = luma(mural);
  const at = (i: 0 | 1 | 2) => (mural[i] * 0.5 + l * tint[i] * 0.5) * entry.brightness;
  return [at(0), at(1), at(2)];
}

function hash(slot: number, index: number): number {
  let h = Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 0x100000000;
}

/** No dropouts with reduced motion or reduced flashing. */
export const calmLight = (reducedMotion: boolean, reduceFlashing: boolean | undefined): boolean =>
  reducedMotion || reduceFlashing === true;

/** Strength of wall `index` at `time` in seconds: a slow breath and, for `dropout`, rare short failures. */
export function wallLevel(flicker: LightWallFlicker, index: number, time: number, calm: boolean): number {
  const { breath, dropout } = LIGHT;
  const level = 1 + breath.depth * Math.sin(2 * Math.PI * breath.hertz * time);
  if (calm || flicker === 'steady') return level;
  return hash(Math.floor(time / dropout.slot), index) < dropout.chance ? dropout.level : level;
}

/** How far the picture has moved down, as a share (0 to 1) of its height. */
export function wallScroll(kind: LightWallKind, time: number, height: number): number {
  return kind === 'fall' ? ((LIGHT.fall * time) / height) % 1 : 0;
}

/** Strength of the light on the floor at `metres` from the wall. */
export function spillAlpha(metres: number): number {
  const { strength, reach } = LIGHT.spill;
  return strength * Math.max(0, 1 - metres / reach) ** 2;
}
