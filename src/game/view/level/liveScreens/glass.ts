/**
 * The glass of a live terminal. The sheet only says where a letter is; every colour comes from the palette of the
 * Zone. A dark Zone has letters of light in its accent on its ink, a white one has ink on lit paper.
 */
import {
  attribute,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  mix,
  sin,
  smoothstep,
  step,
  texture,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type FloatNode as F, hash12, type Vec2Node as P, type Vec3Node as V } from '../../../../engine/fx';
import { glowsLikeALamp } from '../../../../engine/glow';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { LevelUniforms } from '../uniforms';

const GLASS = {
  /** Light of a letter, of the haze round it and of the hatching behind it. */
  letter: 1.9,
  haze: 0.22,
  hatch: 0.1,
  /** Sideways step of the torn band in widths of the sheet, and the seconds it takes to pass. */
  tear: 0.0075,
  pass: 11,
} as const;

const hue = (hex: number): V => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as V;
};

/** The letters at `at`, evened out over the pixel: the sheet has no smaller copies of itself. */
function letters(sheet: THREE.Texture, at: P): F {
  const across = dFdx(uv());
  const down = dFdy(uv());
  let sum = float(0) as F;
  for (const i of [-1, 0, 1])
    for (const k of [-1, 0, 1])
      sum = sum.add(texture(sheet, at.add(across.mul(i / 3)).add(down.mul(k / 3))).r) as F;
  return sum.div(9) as F;
}

/** Light that creeps out of the letters. */
function haze(sheet: THREE.Texture, at: P): F {
  const [x, y] = [0.008, 0.013];
  return texture(sheet, at.add(vec2(x, y)))
    .r.add(texture(sheet, at.add(vec2(-x, y))).r)
    .add(texture(sheet, at.add(vec2(x, -y))).r)
    .add(texture(sheet, at.add(vec2(-x, -y))).r)
    .div(4) as F;
}

export function createGlass(
  sheet: THREE.Texture,
  palette: ZonePalette,
  u: LevelUniforms,
): THREE.NodeMaterial {
  const face = varying(attribute('aFace', 'vec2')) as unknown as P;
  const seed = varying(attribute('aSeed', 'float')) as unknown as F;
  // One band wanders down the glass and pulls its rows aside. It stands still with the clock of the lights.
  const band = fract(face.y.add(u.lightTime.div(GLASS.pass)).add(seed.mul(0.37)));
  const torn = smoothstep(0, 0.02, band).mul(smoothstep(0.07, 0.09, band).oneMinus());
  const at = uv().add(vec2(torn.mul(GLASS.tear), 0)) as unknown as P;

  const ink = letters(sheet, at);
  // Two columns of the tube are dead, and the foot of the glass is worn.
  const column = floor(face.x.mul(46));
  const dead = step(0.955, hash12(vec2(column, seed) as unknown as P));
  const wear = step(
    0.86,
    hash12(floor(vec2(face.x.mul(90), face.y.mul(34)).add(seed.mul(17))) as unknown as P),
  ).mul(smoothstep(0.0, 0.3, face.y).oneMinus());
  const whole = float(1)
    .sub(dead.mul(0.72))
    .mul(float(1).sub(wear.mul(0.65)));

  // Recessed gasket edge and a faint broken registration rule below the rain hood.
  const edgeX = face.x.min(face.x.oneMinus());
  const edgeY = face.y.min(face.y.oneMinus());
  const within = smoothstep(0.008, 0.024, edgeX.min(edgeY));
  const bottomRule = smoothstep(0.04, 0.046, face.y)
    .mul(smoothstep(0.056, 0.062, face.y).oneMinus())
    .mul(step(0.04, edgeX))
    .mul(whole);

  // Drawn shading: strokes that lean, dense under the hood and gone behind the letters.
  const stroke = fract(face.x.mul(26).add(face.y.mul(17)));
  const width = dFdx(face.x).abs().add(dFdy(face.x).abs()).mul(30).clamp(0.05, 0.5);
  const lean = smoothstep(width, 0, stroke.sub(0.5).abs().sub(0.08));
  const hatch = lean.mul(smoothstep(0.55, 1, face.y).mul(0.9).add(0.1)) as F;
  const breath = sin(u.lightTime.mul(1.3).add(seed.mul(2.1)))
    .mul(0.05)
    .add(0.95);

  if (palette.pale) {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
    m.name = 'live-screen-paper';
    const paper = mix(hue(palette.light), hue(palette.accent), hatch.mul(0.35).add(bottomRule.mul(0.45)));
    const drawn = mix(paper, hue(palette.ink), ink.mul(whole).mul(0.94));
    m.colorNode = mix(hue(palette.second), drawn, within);
    return m;
  }
  const m = new THREE.MeshBasicNodeMaterial({ color: 0 });
  m.name = 'live-screen-neon';
  const light = ink
    .mul(whole)
    .mul(GLASS.letter)
    .add(bottomRule.mul(0.42))
    .add(haze(sheet, at).mul(ink.oneMinus()).mul(GLASS.haze))
    .add(hatch.mul(ink.oneMinus()).mul(GLASS.hatch))
    .mul(within)
    .mul(breath);
  // The types name an emissive node only on lit materials; the renderer reads it on all.
  const glowing = m as unknown as THREE.MeshStandardNodeMaterial;
  glowing.emissiveNode = hue(palette.accent).mul(light).add(hue(palette.ink).mul(0.35)) as V;
  glowsLikeALamp(glowing);
  return m;
}
