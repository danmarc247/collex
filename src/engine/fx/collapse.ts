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
  min,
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
import type { FloatNode, Vec2Node, Vec3Node, Vec4Node } from './tsl';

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
  /** 0..1 how much floor paint has lifted off (drives `view/level/paint/lift.ts`, not this step). */
  lift: number;
  /** 0..1 strength of the field of coloured motes the paint leaves rising. */
  motes: number;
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
  lift: 0,
  motes: 0,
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
    motes: uniform(0),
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
      u.motes.value = c.motes;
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

/** Cheap 1D hash in 0..1. */
const hash = (x: FloatNode): FloatNode => fract(sin(x.mul(127.1).add(311.7)).mul(43758.5453)) as FloatNode;

/** A colour from the list by a 0..1 value (wraps), with soft seams. */
function cycleN(t: FloatNode, cols: readonly Vec3Node[]): Vec3Node {
  const n = cols.length;
  const x = fract(t).mul(n);
  let out = cols[0] as Vec3Node;
  for (let i = 1; i < n; i++)
    out = mix(out, cols[i] as Vec3Node, smoothstep(i - 0.18, i + 0.18, x)) as Vec3Node;
  return mix(out, cols[0] as Vec3Node, smoothstep(n - 0.18, n, x)) as Vec3Node;
}

/** Palette of the corridor: ultraviolet, cyan, gold, crimson (and the neon magenta between). */
const corridorColours = (): Vec3Node[] => [
  rgb(C.ultraviolet),
  rgb(C.cyan),
  rgb(C.gold),
  rgb(C.crimson),
  rgb(C.magenta),
];

/** One layer of rising motes in screen space: cells of `scale` per screen height. */
function moteLayer(
  p: Vec2Node,
  aspect: FloatNode,
  time: FloatNode,
  scale: number,
  speed: number,
  seed: number,
) {
  const g = vec2(p.x.mul(aspect), p.y.sub(time.mul(speed))).mul(scale);
  const id = floor(g);
  const f = fract(g).sub(0.5);
  const h = hash(id.x.add(id.y.mul(57.3)).add(seed));
  const h2 = hash(h.mul(91.7).add(seed));
  const h3 = hash(h2.mul(53.1).add(seed));
  const sway = sin(time.mul(1.3).add(h.mul(40))).mul(0.18);
  const c = vec2(h.sub(0.5).mul(0.5).add(sway), h2.sub(0.5).mul(0.6));
  const d = f.sub(c).length();
  const r = h3.mul(0.07).add(0.045);
  const spark = sin(time.mul(5).add(h2.mul(60)))
    .mul(0.3)
    .add(0.7);
  const glow = smoothstep(r.mul(2.4), float(0), d).pow(2).mul(spark);
  // Paint colours: crimson, cyan, gold, magenta, white-hot.
  const col = cycleN(h3.mul(3.7).add(h), [
    rgb(C.crimson),
    rgb(C.cyan),
    rgb(C.gold),
    rgb(C.magenta),
    vec3(1, 1, 1) as Vec3Node,
  ]);
  return { glow, col, alive: h2 };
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

  // The corridor: two parallel walls seen down their length. Depth grows toward the centre line and
  // the walls rush past (time). Each wall is glass: it refracts the frame with the colour channels
  // dispersed, panels tinted from the palette, light streaks racing down radial lanes, neon ribs,
  // scan lines, and a depth fade into an ultraviolet haze around a cold core.
  const aspect = screenSize.x.div(screenSize.y);
  const q = vec2(fromCentre.x.mul(aspect), fromCentre.y);
  const ax = max(abs(q.x), float(0.002));
  const side = step(float(0), q.x);
  const depth = float(0.32).div(ax);
  const along = depth.add(u.time.mul(7.5));
  const lane = q.y.div(ax);
  const pal = corridorColours();

  // Panels: id per panel, tint from the palette.
  const panelId = floor(along.mul(0.18)).add(side.mul(5.3));
  const tint = cycleN(hash(panelId), pal);
  const baseUv = vec2(
    fract(along.mul(0.18).add(sin(q.y.mul(depth).mul(1.7)).mul(0.05))),
    fract(
      q.y
        .mul(depth)
        .mul(0.32)
        .add(0.5)
        .add(sin(along.mul(2.3)).mul(0.04)),
    ),
  );
  // Dispersion grows with the rush: red and blue slide apart along the wall.
  const disp = vec2(float(0.006).add(min(depth, float(40)).mul(0.0004)), 0);
  const refracted = vec3(
    tex.sample(baseUv.add(disp)).r,
    tex.sample(baseUv).g,
    tex.sample(baseUv.sub(disp)).b,
  ) as Vec3Node;
  const glass = refracted.mul(mix(vec3(1.4, 1.4, 1.4), tint.mul(2.6), 0.55)).add(tint.mul(0.1));

  // Thin neon ribs between panels, one colour each.
  const band = fract(along.mul(0.9));
  const stripe = smoothstep(0, 0.02, band).mul(smoothstep(0.12, 0.07, band));
  const ribCol = cycleN(hash(floor(along.mul(0.9)).add(side.mul(3.1))), pal);

  // Light streaks: comets racing toward the viewer down radial lanes of the wall.
  const laneCoord = lane.mul(6).add(6);
  const laneId = floor(laneCoord).add(side.mul(13));
  const laneLine = smoothstep(0.14, 0.03, abs(fract(laneCoord).sub(0.5)));
  const lh = hash(laneId);
  const head = fract(along.mul(float(0.16).add(lh.mul(0.22))).add(lh.mul(9.7)));
  const comet = smoothstep(0, 0.03, head).mul(float(1).sub(head).pow(7));
  const streakCol = cycleN(hash(laneId.add(floor(along.mul(0.16)))), pal);
  const streaks = laneLine.mul(comet);

  // Scan lines and a slow rolling bar, in screen space.
  const scan = mix(float(1), float(0.5), step(float(0.5), fract(screenCoordinate.y.mul(0.34))));
  const roll = sin(p.y.sub(u.time.mul(0.35)).mul(6.2832))
    .max(0)
    .pow(18)
    .mul(0.6);

  // Depth: the far end dissolves into an ultraviolet haze with a cold core; near edges fall back.
  const fog = smoothstep(0.015, 0.34, ax);
  const haze = mix(rgb(C.ultraviolet).mul(0.35), rgb(C.cyan).mul(0.55), smoothstep(0.1, 0, ax)).mul(
    sin(along.mul(1.7)).mul(0.25).add(0.9),
  );
  const near = mix(float(0.5), float(1.35), smoothstep(0.7, 0.06, ax));
  const onWall = smoothstep(0.95, 0.55, abs(lane));
  const lit = glass.add(ribCol.mul(stripe).mul(2.2)).add(streakCol.mul(streaks).mul(3.2));
  const wall = mix(haze, lit.mul(near), fog).mul(scan.add(roll)).mul(onWall);
  const core = smoothstep(0.06, 0, ax)
    .mul(smoothstep(0.3, 0, abs(q.y)))
    .mul(0.7);
  const slit = smoothstep(0.012, 0, abs(q.y)).mul(0.6);
  col = mix(col, wall.add(col.mul(0.12)).add(vec3(0.55, 1, 1).mul(slit.add(core))), u.corridor) as Vec3Node;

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

  // The paint that lifted off the floor rises as coloured motes (three depths, slowest at the back).
  const m1 = moteLayer(p, aspect, u.time, 9, 0.11, 1.3);
  const m2 = moteLayer(p, aspect, u.time, 15, 0.19, 7.1);
  const m3 = moteLayer(p, aspect, u.time, 26, 0.3, 13.7);
  const lay = (m: ReturnType<typeof moteLayer>, k: number) =>
    m.col
      .mul(m.glow)
      .mul(step(m.alive, u.motes.mul(0.24)))
      .mul(k);
  col = col.add(lay(m1, 1.3).add(lay(m2, 1.0)).add(lay(m3, 0.8)).mul(u.motes).mul(1.1)) as Vec3Node;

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
