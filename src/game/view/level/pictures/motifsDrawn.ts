/** Pictures that are constructed or grown: Sectors III to V and the last arena. */
import {
  abs,
  atan,
  clamp,
  cos,
  dot,
  float,
  floor,
  fract,
  length,
  log,
  max,
  min,
  mix,
  mod,
  sin,
  smoothstep,
  step,
  vec2,
} from 'three/tsl';
import { type FloatNode as F, hash11, hash12, type Vec2Node as P } from '../../../../engine/fx';

import { contours, type Ink, inside, line, num, rules, TAU, toRule } from './pens';

const swing = (t: F, turns = 1, ahead: number | F = 0): F => sin(t.mul(turns).add(ahead).mul(TAU)) as F;
const turned = (p: P, angle: number | F): P => {
  const [c, s] = [cos(num(angle)), sin(num(angle))];
  return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))) as P;
};

/** Bloom Gallery: petals inside petals. New ones open in the middle. */
export function petals(p: P, t: F, px: F): Ink {
  const at = p.sub(vec2(0.12, -0.04)) as P;
  const r = length(at).max(1e-3) as F;
  const turn = atan(at.y, at.x).add(r.mul(0.9)) as F;
  // Rounded where two leaves meet, or the seam between them breaks into dots.
  const lobe = cos(turn.mul(3)).pow(2).add(0.02).sqrt() as F;
  const f = r.div(lobe.pow(0.7).mul(0.52).add(0.48)) as F;
  const step_ = 0.085;
  // Wider towards the rim, like leaves that have had more time.
  const grown = log(f.mul(7).add(1)).mul(0.36).sub(t.mul(step_)) as F;
  const edge = contours(grown, step_, 0.0042, px);
  const inner = contours(grown.add(step_ * 0.22) as F, step_, 0.0016, px);
  const vein = line(sin(turn.mul(3)).mul(r).div(3) as F, 0.0018, px).mul(step(0.5, lobe));
  const seen = smoothstep(0.02, 0.05, r);
  return {
    lead: clamp(edge.add(inner.mul(0.55)), 0, 1).mul(seen) as F,
    accent: vein.mul(edge.oneMinus()).mul(0.9).mul(seen) as F,
  };
}

/** Polarized Prism: one bundle of rules, bent anew by every facet it crosses. */
export function refraction(p: P, t: F, px: F): Ink {
  const size = 2.1;
  // A net of triangles: two slanted axes, and which half of the rhombus.
  const q = vec2(p.x.sub(p.y.mul(0.57735)), p.y.mul(1.1547))
    .mul(size)
    .add(vec2(0.3, 0.42)) as P;
  const cell = floor(q) as P;
  const f = fract(q) as P;
  const upper = step(1, f.x.add(f.y)) as F;
  const luck = hash12(cell.add(vec2(upper.mul(37), 11))) as F;
  const way = floor(luck.mul(3)) as F;
  const angle = way.mul(TAU / 6).add(0.28) as F;
  const run = dot(p, vec2(cos(angle), sin(angle))) as F;
  // Wide enough to stay lines at game distance: finer ones melt into a bright pane.
  const gap = 0.094;
  const drawn = rules(run.add(t.mul(gap)) as F, gap, luck.mul(0.009).add(0.0055) as F, px);
  const seam = min(
    min(f.x, f.y),
    min(min(f.x.oneMinus(), f.y.oneMinus()), abs(f.x.add(f.y).sub(1)).mul(Math.SQRT1_2)),
  ).div(size * 1.1) as F;
  const clear = smoothstep(0.008, 0.012, seam);
  const other = step(0.72, fract(luck.mul(9.7))) as F;
  return {
    lead: clamp(
      drawn
        .mul(other.oneMinus())
        .mul(clear)
        .add(line(seam, 0.0022, px)),
      0,
      1,
    ) as F,
    accent: drawn.mul(other).mul(clear) as F,
  };
}

/** White Void: a stippled body in nothing. Only the light goes round before it. */
export function stipple(p: P, t: F, px: F): Ink {
  const gap = 0.0235;
  const q = turned(p, 0.35).div(gap) as P;
  const near = fract(q).sub(0.5) as P;
  const at = turned(floor(q).add(0.5).mul(gap) as P, -0.35).sub(vec2(0.1, 0.02)) as P;
  const r = length(at) as F;
  const ball = 0.37;
  const z = clamp(float(ball * ball).sub(r.mul(r)), 0, 1).sqrt() as F;
  const angle = t.mul(TAU);
  // It stays on the near side, so that the body is never dark and the glass keeps its brightness.
  const light = at.x
    .mul(cos(angle).mul(0.8))
    .add(at.y.mul(sin(angle).mul(0.8)))
    .add(z.mul(0.5))
    .div(ball * 0.95);
  // Latitudes: every few rows the dots thin out, so that the body reads as turned on a lathe.
  const groove = smoothstep(0.012, 0.03, toRule(at.y.add(z.mul(0.35)) as F, 0.105));
  const body = clamp(light, 0.06, 1).mul(groove.mul(0.7).add(0.3)).mul(step(r, ball));
  const dust = hash12(floor(q).add(91))
    .pow(7)
    .mul(smoothstep(0.95, 0.4, r))
    .mul(0.5);
  const tone = max(body, dust.mul(step(ball, r))) as F;
  const dot_ = inside(length(near).sub(tone.sqrt().mul(0.52)).mul(gap) as F, px);
  const fine = mix(dot_, tone.mul(0.8), smoothstep(gap * 0.35, gap * 0.7, px)).mul(step(0.02, tone));
  const c = p.sub(vec2(0.1, 0.02)) as P;
  const orbit = turned(c, -0.32);
  const ring = line(
    length(orbit.mul(vec2(1, 3.4)))
      .sub(0.62)
      .div(1.9) as F,
    0.002,
    px,
  );
  const hidden = step(0, orbit.y).mul(step(length(c), ball));
  return { lead: fine as F, accent: ring.mul(hidden.oneMinus()) as F };
}

/** Schematic Vellum: a compass construction. One arc is always being drawn while another is taken back. */
export function compass(p: P, t: F, px: F): Ink {
  const arc = (x: number, y: number, radius: number, from: number, ahead: number, half: number) => {
    const at = p.sub(vec2(x, y));
    const done = float(0.5)
      .sub(cos(t.add(ahead).mul(TAU)).mul(0.56))
      .clamp(0, 1);
    const along = fract(atan(at.y, at.x).div(TAU).add(from)) as F;
    return line(length(at).sub(radius) as F, half, px).mul(step(along, done)) as F;
  };
  const thin = 0.0022;
  const circles = arc(-0.36, 0, 0.34, 0, 0, thin)
    .max(arc(0, 0, 0.34, 0.3, 0.4, thin))
    .max(arc(0.36, 0, 0.34, 0.6, 0.8, thin))
    .max(arc(-0.18, 0, 0.16, 0.2, 0.2, thin))
    .max(arc(0.18, 0, 0.16, 0.7, 0.6, thin));
  const axis = line(p.y, 0.0014, px)
    .mul(step(fract(p.x.mul(9)), 0.72))
    .max(line(p.x.add(0.18) as F, 0.0014, px))
    .max(line(p.x.sub(0.18) as F, 0.0014, px));
  const slant = line(p.x.mul(0.5).sub(p.y.mul(0.866)) as F, 0.0014, px).max(
    line(p.x.mul(0.5).add(p.y.mul(0.866)) as F, 0.0014, px),
  );
  const long = step(0.5, fract(p.x.mul(4)))
    .mul(0.012)
    .add(0.012) as F;
  const scale = rules(p.x, 0.025, 0.0012, px).mul(step(p.y.add(0.44).abs(), long));
  const bold = arc(0, 0, 0.42, 0.88, 0.1, 0.0075).max(arc(0.36, 0, 0.1, 0.1, 0.6, 0.005));
  const node = (x: number, y: number) => inside(max(p.x.sub(x).abs(), p.y.sub(y).abs()).sub(0.011) as F, px);
  const nodes = node(-0.18, 0.288).max(node(0.18, 0.288)).max(node(-0.18, -0.288)).max(node(0.18, -0.288));
  return {
    lead: clamp(circles.add(axis.max(slant).mul(0.5)).add(scale.mul(0.7)), 0, 1) as F,
    accent: bold.max(nodes) as F,
  };
}

/** Frost Monolith: an ice crystal that takes in water and gives it back. */
export function frost(p: P, t: F, px: F): Ink {
  // Near and cut off by the frame, as under a lens: a whole star would be an emblem.
  const at = turned(p.sub(vec2(-0.44, -0.2)) as P, 0.16);
  const r = length(at) as F;
  const slice = mod(atan(at.y, at.x).add(TAU / 12), TAU / 6).sub(TAU / 12) as F;
  const q = vec2(cos(slice).mul(r), abs(sin(slice)).mul(r)) as P;
  const size = swing(t).mul(0.08).add(1.12) as F;
  // Twigs leave the stem at 60 degrees; u is where on the stem, v how far along the twig.
  const v = q.y.mul(1.1547) as F;
  const u = q.x.sub(q.y.mul(0.57735)) as F;
  const gap = 0.088;
  const root = floor(u.div(gap).add(0.5)).mul(gap) as F;
  const uneven = hash11(root.div(gap).add(41)).mul(0.45).add(0.55) as F;
  const most = size.sub(root).mul(0.5).mul(uneven) as F;
  const twig = line(u.sub(root).mul(0.866) as F, 0.0048, px)
    .mul(smoothstep(0, 0.02, most.sub(v)))
    .mul(step(gap * 0.6, root));
  const tooth = 0.026;
  const back = q.x.add(q.y.mul(0.57735)) as F;
  const teeth = rules(back, tooth, 0.0019, px)
    .mul(inside(u.sub(root).abs().sub(most.sub(v).mul(0.17).min(0.026)) as F, px))
    .mul(step(v, most))
    .mul(step(gap * 0.6, root));
  const stem = line(q.y, 0.0078, px).mul(step(q.x, size));
  const heart = line(q.x.sub(0.055) as F, 0.004, px).max(line(q.x.sub(0.085) as F, 0.0018, px));
  const plate = line(q.x.add(q.y.mul(0.2)).sub(size.mul(0.5)) as F, 0.0018, px).mul(step(q.y, 0.09));
  return {
    lead: clamp(twig.add(stem).add(teeth.mul(0.55)), 0, 1) as F,
    accent: clamp(heart.add(plate), 0, 1) as F,
  };
}

/** Splintered Web: threads under tension, torn in places. */
export function web(p: P, t: F, px: F): Ink {
  const hub = vec2(swing(t).mul(0.022).add(0.2), swing(t, 1, 0.25).mul(0.018).add(0.08));
  const at = p.sub(hub) as P;
  const r = length(at).max(1e-3) as F;
  const n = 15;
  const turn = atan(at.y, at.x).div(TAU).add(0.5).mul(n) as F;
  // Seen from the middle of a sector, a thread between two spokes is straight.
  const sector = mod(floor(turn), n) as F;
  const local = fract(turn).sub(0.5) as F;
  const spoke = line(
    local
      .abs()
      .sub(0.5)
      .mul(r)
      .mul(TAU / n) as F,
    0.0026,
    px,
  );
  const luck = hash11(sector.add(5)) as F;
  const flat = r.mul(cos(local.mul(TAU / n))) as F;
  const slack = luck.sub(0.5).mul(local).mul(0.36) as F;
  const height = log(flat.mul(9).add(1))
    .add(slack)
    .add(swing(t, 1, luck).mul(0.016)) as F;
  const step_ = 0.16;
  const ring = floor(height.div(step_).add(0.5)) as F;
  const whole = step(0.24, hash12(vec2(ring.add(3), sector.add(9)))) as F;
  const slope = float(9).div(flat.mul(9).add(1));
  const thread = line(toRule(height, step_).div(slope) as F, 0.0019, px).mul(whole);
  const marked = step(0.9, hash12(vec2(ring.add(23), sector.add(2)))) as F;
  const taut = line(toRule(height, step_).div(slope) as F, 0.006, px)
    .mul(marked)
    .mul(step(0.08, r));
  return {
    lead: clamp(spoke.add(thread.mul(0.85)), 0, 1).mul(smoothstep(0.012, 0.02, r)) as F,
    accent: taut as F,
  };
}

/** Astrolabe Abyss: graduated orbits, tilted against each other, with one body on each. */
export function orbits(p: P, t: F, px: F): Ink {
  const at = p.sub(vec2(-0.05, 0)) as P;
  let ink = line(length(at).sub(0.035) as F, 0.006, px) as F;
  let bodies = inside(length(at).sub(0.018) as F, px) as F;
  const paths = [
    { size: 0.2, flat: 1.5, tilt: 0.5, turns: 4, from: 0.1, body: 0.013 },
    { size: 0.36, flat: 1.9, tilt: -0.35, turns: 3, from: 0.45, body: 0.018 },
    { size: 0.55, flat: 1.6, tilt: 0.16, turns: 2, from: 0.72, body: 0.024 },
    { size: 0.78, flat: 1.85, tilt: -0.12, turns: 1, from: 0.22, body: 0.017 },
  ];
  for (const { size, flat, tilt, turns, from, body } of paths) {
    const q = turned(at, tilt);
    const round = vec2(q.x, q.y.mul(flat)) as P;
    const l = length(round).max(1e-3) as F;
    // Distance to the ellipse: the value over its slope.
    const slope = length(vec2(round.x, round.y.mul(flat)).div(l)) as F;
    const away = l.sub(size).div(slope) as F;
    const marks = size > 0.5 ? 72 : 36;
    const angle = atan(round.y, round.x).div(TAU) as F;
    const tick = line(toRule(angle, 1 / marks).mul(TAU * size) as F, 0.0015, px).mul(
      step(abs(away.sub(0.012)), 0.01),
    );
    ink = max(ink, max(line(away, 0.0023, px), tick.mul(0.6))) as F;
    const place = t.mul(turns).add(from).mul(TAU) as F;
    const there = vec2(cos(place).mul(size), sin(place).mul(size / flat));
    const gap = length(q.sub(there)) as F;
    bodies = max(
      bodies,
      max(inside(gap.sub(body) as F, px), line(gap.sub(body + 0.014) as F, 0.0016, px)),
    ) as F;
  }
  return { lead: ink.mul(bodies.oneMinus()) as F, accent: bodies };
}

/** Synaptic Cortex: one folded cord, and sparks that light up along it. */
export function folds(p: P, t: F, px: F): Ink {
  const size = 5;
  const q = p.mul(size).add(vec2(0.5, 0.5)) as P;
  const cell = floor(q) as P;
  const f = fract(q).sub(0.5) as P;
  const flip = step(0.5, hash12(cell.add(23)))
    .mul(2)
    .sub(1) as F;
  const g = vec2(f.x.mul(flip), f.y) as P;
  // Two quarter circles per tile, round opposite corners.
  const near = min(length(g.sub(0.5)), length(g.add(0.5))) as F;
  const d = near.sub(0.5).div(size) as F;
  const edge = line(d.abs().sub(0.031) as F, 0.0048, px);
  const cord = line(d.abs().sub(0.013) as F, 0.0016, px).max(
    line(d.abs().sub(0.049) as F, 0.0013, px).mul(0.5),
  );
  // A spark sits where the cord crosses from one tile into the next.
  const side = step(f.x.abs(), f.y.abs()) as F;
  const ahead = mix(vec2(f.x.sign().mul(0.5), 0), vec2(0, f.y.sign().mul(0.5)), side) as P;
  const joint = cell.add(ahead).mul(2).floor() as P;
  const luck = hash12(joint.add(131)) as F;
  const lit = swing(t, 1, luck)
    .mul(0.5)
    .add(0.5)
    .mul(step(0.62, fract(luck.mul(13.7)))) as F;
  const spark = inside(length(f.sub(ahead)).div(size).sub(lit.mul(0.011).add(0.003)) as F, px).mul(lit);
  return { lead: clamp(edge.add(cord.mul(0.7)), 0, 1) as F, accent: spark as F };
}

/** The last arena: rings of a single drop over still water, and what the water makes of them, slice by slice. */
export function horizon(p: P, t: F, px: F): Ink {
  const shore = -0.06;
  const up = p.y.sub(shore) as F;
  const below = step(up, 0) as F;
  // Under the line the picture is cut into slices, thicker the nearer they are, each pushed aside a little.
  const depth = up.negate().max(0) as F;
  const slices = depth.mul(26).add(1).log().mul(3.2) as F;
  const slice = floor(slices) as F;
  const luck = hash11(slice.add(17)) as F;
  const push = luck
    .sub(0.5)
    .mul(depth.mul(0.5).add(0.05))
    .add(swing(t, 1, luck).mul(0.022))
    .mul(below) as F;
  const at = vec2(p.x.add(0.16).add(push), up.abs().mul(below.mul(0.35).add(1)).sub(0.13)) as P;
  const r = length(at) as F;
  const gap = 0.062;
  // Rings go out slowly and grow thin on their way.
  const thick = float(0.0125).sub(r.mul(0.0115)).max(0.0016) as F;
  const rings = line(toRule(r.sub(t.mul(gap)) as F, gap), thick, px).mul(smoothstep(0.012, 0.05, r));
  // Between two slices lies a line of dark water.
  const cut = mix(1, smoothstep(0.1, 0.2, fract(slices)), below) as F;
  const heavy = r.sub(0.262).abs().sub(0.015) as F;
  return {
    lead: rings
      .mul(cut)
      .mul(inside(heavy.sub(0.012) as F, px).oneMinus())
      .mul(below.mul(-0.35).add(1))
      .max(line(up, 0.003, px)) as F,
    accent: inside(heavy, px).mul(cut).mul(below.mul(-0.3).add(1)) as F,
  };
}
