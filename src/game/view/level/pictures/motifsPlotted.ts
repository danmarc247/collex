/** Pictures from ruled lines and measured fields: Sector I, Sector II and the Triptych. */
import {
  atan,
  clamp,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  log,
  mix,
  sin,
  smoothstep,
  step,
  vec2,
} from 'three/tsl';
import { type FloatNode as F, hash11, hash12, hash22, type Vec2Node as P } from '../../../../engine/fx';

import { contours, type Ink, inside, line, rules, TAU, toRule } from './pens';

const swing = (t: F, turns = 1, ahead: number | F = 0): F => sin(t.mul(turns).add(ahead).mul(TAU)) as F;

/** Corroded Noir: a ruled sheet cut into strips, each pushed sideways by its own amount. */
export function rulesCut(p: P, t: F, px: F): Ink {
  const at = p.y.add(0.5).mul(3.8);
  const uneven = at.add(sin(at.mul(2.1)).mul(0.32)) as F;
  const strip = floor(uneven) as F;
  const luck = hash11(strip.add(3)) as F;
  const x = p.x.add(luck.sub(0.5).mul(0.7)).add(swing(t, 1, luck).mul(0.045)) as F;
  // Coarse on purpose: finer bars turn into grain at game distance.
  const gap = 0.104;
  const rule = floor(x.div(gap).add(0.5)) as F;
  const weight = hash11(rule.add(57)) as F;
  const half = weight.pow(3).mul(0.04).add(0.0032) as F;
  const drawn = rules(x, gap, half, px);
  const red = step(0.9, hash11(rule.add(211))) as F;
  const cut = line(fract(uneven).sub(0.5).abs().sub(0.5).div(3.8) as F, 0.006, px);
  const kept = cut.oneMinus() as F;
  return {
    lead: drawn.mul(red.oneMinus()).mul(kept).mul(weight.mul(0.5).add(0.5)) as F,
    accent: drawn.mul(red).mul(kept) as F,
  };
}

/** Sub-Deck Media: a tissue of cells whose walls give way slowly; some are hatched, some have a core. */
export function cells(p: P, t: F, px: F): Ink {
  const size = 4.2;
  const q = p.mul(size) as P;
  const home = floor(q) as P;
  let first = float(9) as F;
  let second = float(9) as F;
  let id = float(0) as F;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cell = home.add(vec2(i, j)) as P;
      const luck = hash22(cell.add(17)) as P;
      const seed = cell
        .add(0.5)
        .add(vec2(sin(luck.x.add(t).mul(TAU)), cos(luck.y.add(t).mul(TAU))).mul(0.13))
        .add(luck.sub(0.5).mul(0.6));
      const away = length(q.sub(seed)) as F;
      const nearer = step(away, first) as F;
      id = mix(id, luck.x.add(luck.y), nearer) as F;
      second = mix(second.min(away), first, nearer) as F;
      first = first.min(away) as F;
    }
  const wall = second.sub(first).div(size) as F;
  const membrane = line(wall, 0.011, px).add(line(wall.sub(0.036) as F, 0.0022, px).mul(0.6));
  const kind = fract(id.mul(7.3)) as F;
  const hatch = rules(p.y, 0.05, 0.0062, px)
    .mul(step(0.66, kind))
    .mul(smoothstep(0.045, 0.06, wall));
  const core = inside(first.div(size).sub(kind.mul(0.03).add(0.012)) as F, px).mul(step(kind, 0.3));
  return { lead: clamp(membrane.add(hatch.mul(0.55)), 0, 1) as F, accent: core as F };
}

/** Cyanotype Vault: a survey sheet. Contour lines of a ground that rises and settles. */
export function survey(p: P, t: F, px: F): Ink {
  const hill = (x: number, y: number, wide: number, high: number, turn: number) => {
    const at = vec2(
      swing(t, 1, turn).mul(0.03).add(x),
      swing(t, 1, turn + 0.25)
        .mul(0.024)
        .add(y),
    );
    const d = p.sub(at);
    return exp(dot(d, d).div(-wide * wide)).mul(high) as F;
  };
  const ground = hill(-0.42, 0.1, 0.34, 1, 0)
    .add(hill(0.3, -0.18, 0.42, 0.85, 0.4))
    .add(hill(0.72, 0.34, 0.3, 0.7, 0.7))
    .sub(hill(-0.02, 0.3, 0.26, 0.45, 0.55))
    .add(p.x.mul(0.25))
    .add(p.y.mul(0.18)) as F;
  const fine = contours(ground, 0.05, 0.0024, px);
  const main = contours(ground, 0.25, 0.0062, px);
  const grid = rules(p.x, 0.25, 0.0014, px).max(rules(p.y, 0.25, 0.0014, px));
  return {
    lead: clamp(fine.mul(0.62).add(main), 0, 1) as F,
    accent: grid.mul(0.8).mul(main.oneMinus()) as F,
  };
}

/** Sodium Lightbox: a mullioned lamp whose louvres open and close, column after column. */
export function louvres(p: P, t: F, px: F): Ink {
  const [across, down] = [0.142, 0.31];
  const col = floor(p.x.div(across)) as F;
  const row = floor(p.y.div(down).add(0.5)) as F;
  const x = fract(p.x.div(across)).sub(0.5).mul(across) as F;
  const y = fract(p.y.div(down).add(0.5)).sub(0.5).mul(down) as F;
  const luck = hash12(vec2(col.add(31), row.add(7))) as F;
  const open = swing(t, 1, col.mul(0.09).add(row.mul(0.21)).add(luck.mul(0.2)) as F)
    .mul(0.42)
    .add(0.52) as F;
  const pane = x
    .abs()
    .sub(across / 2 - 0.013)
    .max(y.abs().sub(down / 2 - 0.014)) as F;
  // Slats: the wider they stand open, the more of each gap is light.
  const slat = 0.0517;
  const light = inside(toRule(y, slat).sub(open.mul(slat * 0.46)) as F, px);
  const even = mix(light, open.mul(0.92), smoothstep(slat * 0.3, slat * 0.6, px));
  const frame = line(pane, 0.0018, px);
  return {
    lead: even.mul(inside(pane.add(0.004) as F, px)).mul(open.mul(0.65).add(0.35)) as F,
    accent: frame.mul(0.42) as F,
  };
}

/** Ferrofluid Forge: the field between two poles that turn against each other. */
export function poles(p: P, t: F, px: F): Ink {
  const turn = swing(t).mul(0.1) as F;
  const reach = swing(t, 1, 0.25).mul(0.015).add(0.4) as F;
  const pole = vec2(cos(turn), sin(turn)).mul(reach) as P;
  const a = p.sub(pole) as P;
  const b = p.add(pole) as P;
  const [ra, rb] = [length(a).max(1e-4), length(b).max(1e-4)];
  // Both fields change by the same amount per metre, known without looking at the neighbours.
  const slope = reach.mul(2).div(ra.mul(rb));
  const angle = atan(a.x.mul(b.y).sub(a.y.mul(b.x)), dot(a, b)) as F;
  const field = (v: F, gap: number, half: number) =>
    line(toRule(v, gap).div(slope) as F, half, px).mul(
      smoothstep(gap * 0.3, gap * 0.6, slope.mul(px)).oneMinus(),
    );
  const lines = field(angle, TAU / 40, 0.0034);
  const heavy = field(angle, TAU / 8, 0.0072);
  const levels = field(log(ra.div(rb)) as F, 0.42, 0.002);
  const body = inside(ra.min(rb).sub(0.052) as F, px);
  const ring = line(ra.min(rb).sub(0.07) as F, 0.004, px);
  const clear = smoothstep(0.06, 0.075, ra.min(rb));
  return {
    lead: clamp(lines.mul(0.75).add(heavy).mul(clear).add(ring), 0, 1) as F,
    accent: clamp(levels.mul(0.5).mul(clear).add(body), 0, 1) as F,
  };
}

/** Amber Dew: drops in the order of a seed head, each growing on its way out. */
export function seedhead(p: P, t: F, px: F): Ink {
  const at = p.sub(vec2(-0.16, -0.05)) as P;
  const r = length(at).max(1e-3) as F;
  const l = log(r);
  const turn = atan(at.y, at.x);
  // 8 spirals one way, 13 the other: together a square grid that is bent round the middle.
  const u = turn.mul(8).add(l.mul(13)).div(TAU).sub(t) as F;
  const v = turn.mul(13).sub(l.mul(8)).div(TAU) as F;
  const cell = vec2(fract(u).sub(0.5), fract(v).sub(0.5)) as P;
  const wide = r.mul(TAU / Math.hypot(8, 13)) as F;
  const drop = length(cell).sub(0.37).mul(wide) as F;
  const lit = length(cell.sub(vec2(0.1, 0.12)))
    .sub(0.3)
    .mul(wide) as F;
  const crescent = inside(drop, px).mul(inside(lit, px).oneMinus());
  const rim = line(drop, 0.0022, px);
  const spark = inside(
    length(cell.sub(vec2(0.13, 0.14)))
      .sub(0.075)
      .mul(wide) as F,
    px,
  );
  const seen = smoothstep(0.035, 0.09, r);
  return {
    lead: clamp(crescent.mul(0.85).add(rim), 0, 1).mul(seen) as F,
    accent: spark.mul(seen) as F,
  };
}

/** Triptych Monolith: two sets of rings laid over each other in three panels. What moves is their beat. */
export function interference(p: P, t: F, px: F): Ink {
  const third = 0.6;
  const panel = floor(p.x.div(third).add(0.5)) as F;
  const x = p.x.sub(panel.mul(third)) as F;
  const q = vec2(p.x, p.y) as P;
  // Wide rings, or the three panes turn blank at game distance.
  const gap = 0.086;
  const rings = (at: P) => {
    const cover = clamp(
      toRule(length(q.sub(at)) as F, gap)
        .sub(gap / 4)
        .negate()
        .div(px)
        .add(0.5),
      0,
      1,
    );
    return mix(cover, 0.5, smoothstep(gap * 0.3, gap * 0.6, px)) as F;
  };
  const apart = panel.mul(0.07).add(0.2) as F;
  const drift = swing(t, 1, panel.mul(0.17)).mul(0.03) as F;
  const a = rings(vec2(apart.negate().sub(drift), -0.08) as P);
  const b = rings(vec2(apart.add(drift), 0.08) as P);
  const pane = x
    .abs()
    .sub(third / 2 - 0.022)
    .max(p.y.abs().sub(0.43)) as F;
  const glass = inside(pane, px);
  return {
    lead: a.mul(b).mul(glass) as F,
    accent: a
      .oneMinus()
      .mul(b.oneMinus())
      .mul(glass)
      .mul(0.55)
      .add(line(pane, 0.002, px))
      .min(1) as F,
  };
}
