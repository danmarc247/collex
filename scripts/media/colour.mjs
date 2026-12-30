/** OKLab, the palettes of the Zones, and the one rule of all generated media: lightness stays, hue comes from the Zone. */
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes.ts';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** sRGB 0 to 1 in, [L, a, b] out. */
export function toLab(r, g, b) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toLinearRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** [L, a, b] in, sRGB 0 to 1 out, pulling chroma radially inside the sRGB gamut so the hue never drifts. */
export function toRgb(L, a, b) {
  let lo = 0;
  let hi = 1;
  let rgb = toLinearRgb(L, a, b);
  if (rgb.some((v) => v < 0 || v > 1)) {
    for (let step = 0; step < 12; step++) {
      const mid = (lo + hi) * 0.5;
      const test = toLinearRgb(L, a * mid, b * mid);
      if (test.every((v) => v >= 0 && v <= 1)) lo = mid;
      else hi = mid;
    }
    rgb = toLinearRgb(L, a * lo, b * lo);
  }
  return rgb.map((v) => gam(Math.min(1, Math.max(0, v))));
}

const labOf = (hex) => toLab((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

/** Hard chroma ceiling strictly below attack warnings and coloured loot tiers. */
const MAX_CHROMA = 0.142;

/**
 * The two hues of a place as rows of 256 sRGB colours over lightness. Colour is strongest at the lightness of the
 * palette and fades towards black and white, so nothing gets louder than the palette itself.
 */
export function ramps(place, lead) {
  const palette = ZONE_PALETTES[place];
  if (!palette) throw new Error(place);
  const pair = lead === 'accent' ? [palette.accent, palette.light] : [palette.light, palette.accent];
  return pair.map((hex) => {
    const [top, rawA, rawB] = labOf(hex);
    const c = Math.hypot(rawA, rawB);
    const cap = c > MAX_CHROMA ? MAX_CHROMA / c : 1;
    const [a, b] = [rawA * cap, rawB * cap];
    return Array.from({ length: 256 }, (_, i) => {
      const L = i / 255;
      const k = L <= top ? L / Math.max(top, 0.01) : (1 - L) / Math.max(1 - top, 0.01);
      return toRgb(L, a * k, b * k);
    });
  });
}
