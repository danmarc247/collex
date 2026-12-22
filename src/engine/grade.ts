export type RGB = readonly [number, number, number];
export interface GradeParams {
  readonly lift: RGB;
  readonly gain: RGB;
  readonly gamma: number;
  readonly saturation: number;
  readonly shadowTint: RGB;
  readonly highlightTint: RGB;
  readonly split: number;
  readonly bleach: number;
  readonly vignette: number;
  readonly bloomTint: RGB;
}
const white: RGB = [1, 1, 1];
export const NEUTRAL_GRADE: GradeParams = {
  lift: [0, 0, 0],
  gain: white,
  gamma: 1,
  saturation: 1,
  shadowTint: white,
  highlightTint: white,
  split: 0,
  bleach: 0,
  vignette: 0.28,
  bloomTint: white,
};
function channels(f: (i: 0 | 1 | 2) => number): RGB {
  return [f(0), f(1), f(2)];
}
export function hexLinear(hex: string): RGB {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Invalid grade colour ${hex}`);
  return channels((i) => {
    const v = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
}
const unit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export function luma([r, g, b]: RGB) {
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
export function normalizedTint(c: RGB): RGB {
  const l = luma(c);
  return l === 0 ? white : channels((i) => c[i] / l);
}
export function applyGradeCpu(rgb: RGB, g: GradeParams): RGB {
  const base = channels((i) => {
    const x = rgb[i] * g.gain[i];
    return Math.max(0, x + g.lift[i] * (1 - unit(x))) ** (1 / g.gamma);
  });
  const l = luma(base);
  const shadow = normalizedTint(g.shadowTint),
    light = normalizedTint(g.highlightTint);
  const ws = g.split * (1 - smooth(unit(l / 0.35))),
    wh = g.split * smooth(unit((l - 0.35) / 0.65));
  const toned = channels((i) => mix(mix(mix(l, base[i], g.saturation), l * shadow[i], ws), l * light[i], wh));
  const bleach = Math.max(0, luma(toned) * 1.6 - 0.108);
  return channels((i) => Math.max(0, mix(toned[i], bleach, g.bleach)));
}

export function lerpGrade(a: GradeParams, b: GradeParams, u: number): GradeParams {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const rgb = (x: RGB, y: RGB) => channels((i) => mix(x[i], y[i], u));
  return {
    lift: rgb(a.lift, b.lift),
    gain: rgb(a.gain, b.gain),
    gamma: mix(a.gamma, b.gamma, u),
    saturation: mix(a.saturation, b.saturation, u),
    shadowTint: rgb(a.shadowTint, b.shadowTint),
    highlightTint: rgb(a.highlightTint, b.highlightTint),
    bloomTint: rgb(a.bloomTint, b.bloomTint),
    split: mix(a.split, b.split, u),
    bleach: mix(a.bleach, b.bleach, u),
    vignette: mix(a.vignette, b.vignette, u),
  };
}

export function createGradeFade(initial = NEUTRAL_GRADE) {
  let from = initial,
    to = initial,
    start = 0;
  const blend = (tick: number) => (from === to ? 1 : smooth(unit((tick - start) / 54)));
  const at = (tick: number) => lerpGrade(from, to, blend(tick));
  return {
    at,
    blend,
    target(next: GradeParams, tick: number, instant = false) {
      if (next === to && !instant) return;
      from = instant ? next : at(tick);
      to = next;
      start = tick;
    },
  };
}
