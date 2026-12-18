/**
 * The Collapse step of the post stack (design bible, section 9: shader and colour pipeline).
 * Full-screen TSL, no GLSL; works on the WebGL 2 fallback.
 *
 * `collapseGrade` runs on the graded image, before vignette and fade:
 *   radial channel split (R, G and B pulled apart along the vector from the screen centre),
 *   phase A sodium burn (amber and teal bleeding into magenta),
 *   phase B polygonal bleed (edges glow white, solids drop to 20 %),
 *   the corridor (two parallel walls of refracted light rushing past),
 *   phase C prismatic overexposure (additive ultraviolet, cyan, gold and crimson streaks),
 *   exposure (up to optical white-out).
 * `collapseBlackout` runs after the fade: hard black and the hairline cyan streak that shrinks to
 * a one-pixel dot.
 *
 * Every number the game drives is a uniform; the graph is built once and compiled on first use.
 */
import {
  abs,
  convertToTexture,
  float,
  floor,
  fract,
  max,
  mix,
  screenCoordinate,
  screenSize,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { FloatNode, Vec3Node, Vec4Node } from './tsl';

/** What the game writes each frame while the Collapse runs. */
export interface CollapseControls {
  /** Off: the step is not in the output graph at all. */
  on: boolean;
  /** Radial channel split in screen units (0.002 to 0.45). */
  split: number;
  /** Linear exposure multiplier (1 to 12). */
  exposure: number;
  /** 0..1 phase A, sodium burn. */
  burn: number;
  /** 0..1 phase B, polygonal bleed. */
  wire: number;
  /** 0..1 the corridor of refracted light. */
  corridor: number;
  /** 0..1 phase C, prismatic overexposure. */
  prism: number;
  /** Seconds since the sequence began; drives the corridor's rush and the streaks. */
  time: number;
  /** 0..1 hard black over everything (under the line). */
  black: number;
  /** Half-width of the cyan hairline as a share of the screen width; < 0 hides it. 0 is a 1 x 1 dot. */
  line: number;
}

export const idleCollapse = (): CollapseControls => ({
  on: false,
  split: 0.002,
  exposure: 1,
  burn: 0,
  wire: 0,
  corridor: 0,
  prism: 0,
  time: 0,
  black: 0,
  line: -1,
});

/** Palette of the sequence (GAME.md neon plus the bible's "liquid gold"). */
const C = {
  amber: [1.0, 0.56, 0.12],
  teal: [0.05, 0.55, 0.55],
  magenta: [1.0, 0.12, 0.55],
  ultraviolet: [0.48, 0.24, 1.0],
  cyan: [0.09, 0.88, 0.82],
  gold: [1.0, 0.78, 0.25],
  crimson: [0.86, 0.05, 0.22],
} as const;
const rgb = (c: readonly number[]) => vec3(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0);

export function createCollapseUniforms() {
  const u = {
    split: uniform(0.002),
    exposure: uniform(1),
    burn: uniform(0),
    wire: uniform(0),
    corridor: uniform(0),
    prism: uniform(0),
    time: uniform(0),
    black: uniform(0),
    line: uniform(-1),
    set(c: CollapseControls) {
      u.split.value = c.split;
      u.exposure.value = c.exposure;
      u.burn.value = c.burn;
      u.wire.value = c.wire;
      u.corridor.value = c.corridor;
      u.prism.value = c.prism;
      u.time.value = c.time;
      u.black.value = c.black;
      u.line.value = c.line;
    },
  };
  return u;
}
export type CollapseUniforms = ReturnType<typeof createCollapseUniforms>;

const luma = (c: Vec3Node): FloatNode => c.dot(vec3(0.2126, 0.7152, 0.0722)) as FloatNode;

/** Picks one of four colours by a 0..1 value, with soft seams. */
function cycle4(t: FloatNode, a: Vec3Node, b: Vec3Node, c: Vec3Node, d: Vec3Node): Vec3Node {
  const x = fract(t).mul(4);
  const ab = mix(a, b, smoothstep(0.8, 1.2, x));
  const abc = mix(ab, c, smoothstep(1.8, 2.2, x));
  const abcd = mix(abc, d, smoothstep(2.8, 3.2, x));
  return mix(abcd, a, smoothstep(3.8, 4.0, x)) as Vec3Node;
}

/** Radial split, grading phases, corridor and exposure over the graded image. */
export function collapseGrade(input: Vec4Node, u: CollapseUniforms): Vec4Node {
  const tex = convertToTexture(input);
  const p = uv();
  const fromCentre = p.sub(0.5);
  const off = fromCentre.mul(u.split.mul(2));
  const r = tex.sample(p.sub(off)).r;
  const g = tex.sample(p).g;
  const b = tex.sample(p.add(off)).b;
  let col = vec3(r, g, b) as Vec3Node;
  const l = luma(col);

  // Phase A: sodium burn. Shadows go industrial teal, lights toxic amber, then magenta bleeds in.
  const burnt = mix(
    rgb(C.teal).mul(l.mul(2.2).add(0.02)),
    rgb(C.amber).mul(l.mul(2.4)),
    smoothstep(0.04, 0.35, l),
  );
  const bled = mix(burnt, rgb(C.magenta).mul(l.mul(2.6).add(0.03)), smoothstep(0.5, 1, u.burn).mul(0.6));
  col = mix(col, bled, u.burn) as Vec3Node;

  // Phase B: polygonal bleed. Luminance edges glow electric white; solids drop to 20 %.
  const px = vec2(1, 1).div(screenSize);
  const lx = luma(tex.sample(p.add(vec2(px.x, 0))).rgb as Vec3Node).sub(
    luma(tex.sample(p.sub(vec2(px.x, 0))).rgb as Vec3Node),
  );
  const ly = luma(tex.sample(p.add(vec2(0, px.y))).rgb as Vec3Node).sub(
    luma(tex.sample(p.sub(vec2(0, px.y))).rgb as Vec3Node),
  );
  const edge = smoothstep(0.03, 0.18, abs(lx).add(abs(ly)));
  col = mix(col, col.mul(0.2).add(vec3(1, 1, 1).mul(edge.mul(1.6))), u.wire) as Vec3Node;

  // The corridor: two parallel walls seen down their length. Depth grows toward the centre line,
  // the walls rush past (time), their surface refracts the frame and carries neon bands.
  const aspect = screenSize.x.div(screenSize.y);
  const q = vec2(fromCentre.x.mul(aspect), fromCentre.y);
  const ax = max(abs(q.x), float(0.002));
  const depth = float(0.32).div(ax);
  const along = depth.add(u.time.mul(7.5));
  // Thin neon ribs between panels; each panel carries the frame itself, warped like glass.
  const band = fract(along.mul(0.9));
  const stripe = smoothstep(0, 0.02, band).mul(smoothstep(0.12, 0.07, band));
  const panelUv = vec2(
    fract(along.mul(0.18).add(sin(q.y.mul(depth).mul(1.7)).mul(0.05))),
    fract(
      q.y
        .mul(depth)
        .mul(0.32)
        .add(0.5)
        .add(sin(along.mul(2.3)).mul(0.04)),
    ),
  );
  const refracted = tex.sample(panelUv).rgb as Vec3Node;
  const hue = cycle4(
    floor(along.mul(0.9)).mul(0.27),
    rgb(C.cyan),
    rgb(C.magenta),
    rgb(C.gold),
    rgb(C.ultraviolet),
  );
  // Far end glows, the near edges fall back; the very centre is the vanishing void.
  const far = smoothstep(0.0, 0.05, ax).mul(mix(float(0.45), float(1.4), smoothstep(0.7, 0.06, ax)));
  const onWall = smoothstep(0.95, 0.55, abs(q.y).div(ax));
  const glass = refracted.mul(2.4).add(hue.mul(0.08));
  const wall = glass.add(hue.mul(stripe).mul(2.2)).mul(far).mul(onWall);
  const slit = smoothstep(0.012, 0, abs(q.y)).mul(0.6);
  col = mix(col, wall.add(col.mul(0.12)).add(vec3(0.7, 1, 1).mul(slit)), u.corridor) as Vec3Node;

  // Phase C: prismatic overexposure. Additive streaks cycling ultraviolet, cyan, gold, crimson.
  const wave = sin(
    p.y
      .mul(46)
      .add(u.time.mul(9))
      .add(sin(p.x.mul(3.1).add(u.time)).mul(4)),
  );
  const streak = max(wave, float(0)).pow(5);
  const prismHue = cycle4(
    p.y.mul(2.6).add(u.time.mul(0.35)) as FloatNode,
    rgb(C.ultraviolet),
    rgb(C.cyan),
    rgb(C.gold),
    rgb(C.crimson),
  );
  col = col.add(prismHue.mul(streak).mul(u.prism.mul(3))) as Vec3Node;

  // Exposure toward white-out: scale and lift, so even black reaches white at the top.
  const lifted = col.mul(u.exposure).add(vec3(1, 1, 1).mul(u.exposure.sub(1).mul(0.09)));
  return vec4(lifted, 1) as Vec4Node;
}

/** After the fade: hard black, then the hairline cyan streak (1 px tall) that shrinks to a dot. */
export function collapseBlackout(input: Vec4Node, u: CollapseUniforms): Vec4Node {
  const black = mix(input.rgb, vec3(0, 0, 0), u.black);
  // Pixel centres sit on .5; the centre pixel is exact, so the dot is one pixel.
  const centre = floor(screenSize.mul(0.5)).add(0.5);
  const d = abs(screenCoordinate.xy.sub(centre));
  const halfWidth = max(u.line.mul(screenSize.x), float(0.25));
  const onLine = step(d.y, float(0.25))
    .mul(step(d.x, halfWidth))
    .mul(step(float(0), u.line));
  return vec4(mix(black, rgb(C.cyan).mul(1.4), onLine), 1) as Vec4Node;
}
