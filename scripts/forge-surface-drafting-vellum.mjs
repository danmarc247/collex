/**
 * Computes the floor and wall set `forge_drafting_vellum` of Schematic Vellum and Outpost IV (style-refs/ref-28)
 * into public/assets/textures/: white drafting vellum with paper grain, hairline graphite construction lines and a
 * few crimson and cyan projection arcs, all lightly pressed into the sheet.
 * Every pixel is computed here; no outside material is used. Same script, same bytes.
 *
 *   node scripts/forge-surface-drafting-vellum.mjs
 *
 * Attack warnings on the floor are filled red shapes with a rim. So that no drawing can be taken for one, coloured
 * ink is only ever a stroke of 22 mm, is never filled and never closes to a ring.
 */
import {
  linear,
  mix,
  Plane,
  rngFrom,
  smooth,
  tileFbm,
  tileNoise,
  writeSurface,
} from './lib/surface-forge.mjs';

/** Pixels along one side of the drafting vellum maps (341 px/m over 6 m). */
const MAP_SIZE = 2048;
/** Metres covered by one repeat. One pixel is about 3 mm. */
const TILE = 6;
const PIXEL = TILE / MAP_SIZE;
const r = rngFrom('forge_drafting_vellum');
const TURN = Math.PI / 180;

const graphite = new Plane(MAP_SIZE);
const crimson = new Plane(MAP_SIZE);
const cyan = new Plane(MAP_SIZE);

/** Presses a pen of `width` metres on the point (x, y), in metres. Strokes that cross do not add up. */
function pen(ink, x, y, width, strength) {
  const half = width / 2;
  ink.stamp(x / TILE, y / TILE, (half + PIXEL) / TILE, (du, dv, old) => {
    const d = Math.hypot(du, dv) * TILE;
    return Math.max(old, strength * (1 - smooth(half - PIXEL / 2, half + PIXEL / 2, d)));
  });
}
/** Dash patterns: is the pen down after `s` metres? */
const solid = () => true;
const dashed = (s) => s % 0.16 < 0.1;
const centre = (s) => s % 0.5 < 0.36 || (s % 0.5 > 0.41 && s % 0.5 < 0.45);

function line(ink, x0, y0, x1, y1, width, strength, style = solid) {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.ceil(long / (PIXEL * 0.4));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    if (style(t * long)) pen(ink, mix(x0, x1, t), mix(y0, y1, t), width, strength);
  }
}
/** Arc around (x, y) from angle `from` over `sweep` degrees. */
function arc(ink, x, y, radius, from, sweep, width, strength, style = solid) {
  const long = radius * sweep * TURN;
  const n = Math.ceil(long / (PIXEL * 0.4));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const a = (from + sweep * t) * TURN;
    if (style(t * long)) pen(ink, x + Math.cos(a) * radius, y + Math.sin(a) * radius, width, strength);
  }
}
/** Short marks across an arc, every `step` degrees. */
function ticks(ink, x, y, radius, from, sweep, step, length, strength) {
  for (let a = from; a <= from + sweep; a += step) {
    const c = Math.cos(a * TURN);
    const s = Math.sin(a * TURN);
    line(
      ink,
      x + c * radius,
      y + s * radius,
      x + c * (radius + length),
      y + s * (radius + length),
      0.012,
      strength,
    );
  }
}

const HAIR = 0.012;
const FINE = 0.018;
/** Coloured strokes; an attack mark has a rim of at least 100 mm between two dark lines of 75 mm. */
const INK = 0.022;

// Centre lines through both hubs and two diagonals; each runs once round the sheet and meets itself.
// The hubs stand so that no arc runs along an edge of the sheet, where a repeat would show it.
const A = { x: 1.9, y: 1.9 };
const B = { x: 4.7, y: 4.42 };
for (const h of [A, B]) {
  line(graphite, 0, h.y, TILE, h.y, HAIR, 0.65, centre);
  line(graphite, h.x, 0, h.x, TILE, HAIR, 0.65, centre);
}
line(graphite, 0, 3.4, TILE, 3.4 + TILE, HAIR, 0.45);
line(graphite, 0, 0.6, TILE, 0.6 - TILE, HAIR, 0.45);

// Hub A: open arcs that step outwards, a fan of measuring rays, one crimson and one cyan projection.
for (let k = 0; k < 9; k++) {
  const from = 150 + 60 * r();
  arc(
    graphite,
    A.x,
    A.y,
    0.42 + k * 0.23,
    from,
    95 + 75 * r(),
    k % 4 === 0 ? FINE : HAIR,
    k % 4 === 0 ? 0.95 : 0.7,
  );
}
ticks(graphite, A.x, A.y, 2.26, 165, 100, 4, 0.06, 0.6);
for (let a = 12; a <= 66; a += 4.5) {
  const c = Math.cos(a * TURN);
  const s = Math.sin(a * TURN);
  line(graphite, A.x + c * 0.5, A.y + s * 0.5, A.x + c * 2.5, A.y + s * 2.5, HAIR, 0.5);
}
arc(crimson, A.x, A.y, 1.72, 196, 78, INK, 1);
arc(crimson, A.x, A.y, 1.8, 214, 40, FINE, 0.85, dashed);
arc(cyan, A.x, A.y, 1.24, 238, 84, INK, 1);

// Hub B: the counterpart, turned round.
for (let k = 0; k < 7; k++) {
  const from = -40 + 70 * r();
  arc(
    graphite,
    B.x,
    B.y,
    0.36 + k * 0.27,
    from,
    85 + 70 * r(),
    k % 3 === 0 ? FINE : HAIR,
    k % 3 === 0 ? 0.95 : 0.7,
  );
}
ticks(graphite, B.x, B.y, 0.9, 10, 120, 10, 0.05, 0.6);
arc(cyan, B.x, B.y, 1.86, 28, 66, INK, 1);
arc(cyan, B.x, B.y, 1.94, 44, 34, FINE, 0.85, dashed);
arc(crimson, B.x, B.y, 1.04, -24, 58, INK, 1);

// Long shallow curves that tie the hubs together.
arc(graphite, 3.1, 7.2, 4.1, 232, 74, HAIR, 0.42);
arc(graphite, 3.1, 7.2, 4.18, 240, 52, HAIR, 0.3, dashed);

// A dimension line with end marks, and small registration crosses.
line(graphite, 3.35, 0.72, 5.45, 0.72, HAIR, 0.6);
for (const x of [3.35, 4.05, 5.45]) line(graphite, x - 0.05, 0.77, x + 0.05, 0.67, FINE, 0.8);
for (const [x, y] of [
  [3.2, 2.95],
  [0.5, 4.9],
  [5.5, 2.2],
  [2.3, 5.5],
]) {
  line(graphite, x - 0.09, y, x + 0.09, y, HAIR, 0.8);
  line(graphite, x, y - 0.09, x, y + 0.09, HAIR, 0.8);
}

// The sheet: slow waves from damp, fine grain, and long fibres in both directions.
const wave = tileFbm(r, 3, 3);
const tooth = tileNoise(r, 256);
const grain = tileFbm(r, 96, 3);
const across = tileNoise(r, 28, 380);
const along = tileNoise(r, 380, 28);
const fibre = (u, v) => Math.max(smooth(0.72, 0.95, across(u, v)), smooth(0.76, 0.97, along(u, v)));

const height = new Plane(MAP_SIZE).fill(
  (u, v, i) =>
    0.0045 * wave(u, v) +
    0.0011 * grain(u, v) +
    0.0005 * tooth(u, v) +
    0.0007 * fibre(u, v) -
    // The pencil leaves a groove, coloured ink stands on the paper.
    0.0016 * graphite.px[i] +
    0.0014 * Math.max(crimson.px[i], cyan.px[i]),
);

const PAPER = linear(0xf4f3ef);
const GRAPHITE = linear(0x2b2e34);
const CRIMSON = linear(0xb02a44);
const CYAN = linear(0x1f7fa6);

await writeSurface('forge_drafting_vellum', {
  size: MAP_SIZE,
  tile: TILE,
  height,
  color: (u, v, i) => {
    const shade = 0.93 + 0.07 * grain(u, v) + 0.035 * (wave(u, v) - 0.5) + 0.03 * fibre(u, v);
    return PAPER.map((p, c) => {
      const drawn = mix(p * shade, GRAPHITE[c], graphite.px[i]);
      return mix(mix(drawn, CYAN[c], cyan.px[i]), CRIMSON[c], crimson.px[i]);
    });
  },
  rough: (u, v, i) => 0.9 - 0.07 * grain(u, v) - 0.14 * graphite.px[i],
});
