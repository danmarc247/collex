/**
 * The marks a fight leaves, as shapes of the shared ground batch (`../decals.ts`). Each is one flat square;
 * small pieces lie in the cells of a grid, so a handful of them costs one look-up per pixel and no texture.
 *
 * `p` runs from -1 to 1. `amount` (0 to 1) says how much of the mark is there, `seed` which one it is.
 * `tone` multiplies the colour of the mark: below 1 a hole or soot, above 1 an edge that catches light.
 */
import {
  abs,
  atan,
  float,
  floor,
  fract,
  hash,
  If,
  length,
  max,
  mix,
  mod,
  sin,
  smoothstep,
  step,
  vec2,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

export interface TraceInput {
  readonly shape: F;
  readonly p: V2;
  readonly amount: F;
  readonly seed: F;
  /** Half the width of the mark in metres. */
  readonly half: F;
  readonly form: F;
  /** Size of a pixel in units of `p`, taken outside of any branch. */
  readonly pixel: F;
}

/** First number of the shapes; `DECAL` names them. */
const CASING = 6;
const CHIPS = 7;
const BURN = 8;
const GOUGE = 9;
const TURN = Math.PI * 2;
/** Casings in a full mark. Two of the nine cells stay empty, so nobody sees the grid. */
export const CASINGS = 7;

const f = (node: unknown) => node as F;
/** 1 inside, 0 outside, soft over one pixel. */
const within = (distance: F, pixel: F) => f(smoothstep(pixel.mul(-0.5), pixel.mul(0.5), distance).oneMinus());

function rotated(v: V2, angle: F): { u: F; v: F } {
  const c = f(angle.cos());
  const s = f(angle.sin());
  return { u: f(v.x.mul(c).add(v.y.mul(s))), v: f(v.y.mul(c).sub(v.x.mul(s))) };
}

/** Writes `cover` and `tone` of a trace. Call inside a TSL function. */
export function drawTrace(i: TraceInput, cover: F, tone: F): void {
  const set = (c: F, t: F) => {
    (cover as unknown as { assign(n: F): void }).assign(c);
    (tone as unknown as { assign(n: F): void }).assign(t);
  };
  If(i.shape.lessThan(CASING + 0.5), () => casings(i, set))
    .ElseIf(i.shape.lessThan(CHIPS + 0.5), () => chips(i, set))
    .ElseIf(i.shape.lessThan(BURN + 0.5), () => burn(i, set))
    .ElseIf(i.shape.lessThan(GOUGE + 0.5), () => gouge(i, set))
    .Else(() => arcs(i, set));
}

type Put = (cover: F, tone: F) => void;

/** The cell of an n by n grid a point is in: its number, and the point seen from its middle. */
function cell(p: V2, n: number): { id: F; at: V2 } {
  const grid = floor(p.add(1).mul(n / 2)).clamp(0, n - 1);
  const at = p.sub(
    grid
      .add(0.5)
      .mul(2 / n)
      .sub(1),
  ) as unknown as V2;
  return { id: f(grid.x.add(grid.y.mul(n))), at };
}

function casings({ p, amount, seed, half, form, pixel }: TraceInput, put: Put): void {
  const { id, at } = cell(p, 3);
  const key = id.add(seed.mul(9));
  const there = step(mod(id.mul(4).add(seed), 9).add(0.5), amount.mul(CASINGS));
  const shift = vec2(hash(key.add(1009)), hash(key.add(2003)))
    .sub(0.5)
    .mul(0.26);
  const place = at.sub(shift).mul(half) as unknown as V2;
  const angle = f(hash(key.add(3001)).mul(TURN));
  const px = f(pixel.mul(half));
  // A shell is short and thick, a case long and thin. Metres; larger than life, like the litter.
  const long = f(mix(0.082, 0.07, form));
  const wide = f(mix(0.019, 0.028, form));
  const box = ({ u, v }: { u: F; v: F }) => f(max(abs(u).sub(long), abs(v).sub(wide)));
  const q = rotated(place, angle);
  const body = within(box(q), px);
  const shade = within(box(rotated(place.sub(0.014) as unknown as V2, angle)), f(px.add(0.012)));
  // Light from above on a round thing, a bright head, and a dark mouth.
  const round = f(abs(q.v.div(wide).add(0.3)).mul(-0.75).add(1.1));
  const head = step(q.u, long.mul(mix(-0.86, -0.4, form)));
  const mouth = step(long.mul(0.86), q.u);
  const metal = f(round.mul(head.mul(0.35).add(1)).mul(mouth.mul(-0.75).add(1)));
  put(f(max(body, shade.mul(0.55)).mul(there)), f(mix(float(0.03), metal, body)));
}

function chips({ p, amount, seed, form, pixel }: TraceInput, put: Put): void {
  const { id, at } = cell(p, 7);
  const key = id.add(seed.mul(49));
  // Dense where the blow landed, single pieces around it.
  const there = step(hash(key.add(17)), amount.mul(float(1.25).sub(length(p).mul(1.35)).max(0)));
  const big = hash(key.add(4001));
  const size = f(mix(0.03, 0.085, big.mul(big)));
  // As far from the middle of its cell as the piece has room.
  const room = float(0.125).sub(size).max(0).mul(2);
  const shift = vec2(hash(key.add(1013)), hash(key.add(2011)))
    .sub(0.5)
    .mul(room);
  const q = rotated(at.sub(shift) as unknown as V2, f(hash(key.add(3011)).mul(TURN)));
  const slim = mix(hash(key.add(5003)).mul(0.4).add(0.5), 0.3, form);
  // A square with one corner broken off.
  const edge = f(
    max(
      max(abs(q.u).sub(size), abs(q.v).sub(size.mul(slim))),
      q.u.add(q.v).mul(Math.SQRT1_2).sub(size.mul(0.62)),
    ),
  );
  const body = within(edge, pixel);
  const rim = within(f(edge.sub(0.014)), pixel);
  const hole = step(hash(key.add(6007)), float(0.36).mul(form.oneMinus()));
  const facet = mix(float(0.6), float(1.25), step(0, q.v));
  const inside = mix(facet, float(0.08), hole);
  put(f(max(body, rim.mul(0.7)).mul(there)), f(mix(float(0.05), inside, body)));
}

function burn({ p, seed }: TraceInput, put: Put): void {
  const r = length(p);
  const a = atan(p.x, p.y);
  const edge = sin(a.mul(3).add(seed))
    .mul(0.09)
    .add(sin(a.mul(7).add(seed.mul(2.3))).mul(0.06))
    .add(sin(a.mul(17).add(seed.mul(3.1))).mul(0.04))
    .add(0.7);
  // Blotches, and a fine grain below the size of a pixel at play distance.
  const blotch = sin(p.x.mul(9).add(seed))
    .mul(sin(p.y.mul(11).sub(seed.mul(1.9))))
    .mul(0.08);
  const grain = hash(cell(p, 160).id).mul(0.14).add(blotch).add(0.86);
  const soot = smoothstep(edge.mul(0.7), edge, r).oneMinus();
  const rays = smoothstep(
    0.55,
    1,
    sin(a.mul(19).add(sin(a.mul(5).add(seed)).mul(3)))
      .mul(0.5)
      .add(0.5),
  )
    .mul(smoothstep(0.5, 0.98, r).oneMinus())
    .mul(smoothstep(0.25, 0.5, r));
  // Black in the middle, ash towards the rim: it shows on a black floor as on a white one.
  const rim = smoothstep(0.35, 0.8, r.div(edge));
  put(f(max(soot, rays.mul(0.6)).mul(grain).mul(rim.mul(-0.45).add(1))), f(mix(float(0.05), float(1), rim)));
}

/** One to three strokes along the mark: a dark groove with a burr on one side. */
function gouge({ p, amount, seed, form, pixel }: TraceInput, put: Put): void {
  let cover = float(0) as unknown as F;
  let tone = float(0.08) as unknown as F;
  [0, -0.52, 0.52].forEach((side, n) => {
    const key = seed.mul(3).add(n * 811);
    const x = p.x.sub(p.y.mul(p.y).mul(form.oneMinus().mul(0.2))).sub(hash(key).sub(0.5).mul(0.2).add(side));
    const from = hash(key.add(97)).mul(0.5).sub(1);
    const to = hash(key.add(193)).mul(-0.5).add(1);
    const along = p.y.sub(from).div(to.sub(from)).mul(2).sub(1);
    const width = form.mul(along.mul(along).oneMinus().max(0));
    const line = within(f(abs(x).sub(width)), pixel).mul(step(abs(along), 1));
    const worn = hash(key.add(floor(p.y.add(1).mul(12))))
      .mul(0.45)
      .add(0.55);
    const here = f(line.mul(worn).mul(step(n + 0.5, amount.mul(3))));
    tone = f(mix(tone, mix(float(0.08), float(1.2), step(0, x)), step(cover, here)));
    cover = f(max(cover, here));
  });
  put(cover, tone);
}

/**
 * Arms that run out from a point. `form` 0: a current, in crooked lines of ash with soot along them. `form` 1: a
 * hammer blow, in jagged dark cracks with crushed pale edges.
 */
function arcs({ p, seed, form, pixel }: TraceInput, put: Put): void {
  const r = length(p);
  const a = atan(p.x, p.y);
  const jag = (x: F) => abs(fract(x).sub(0.5)).mul(4).sub(1);
  const arms = (count: number, wave: number, width: number, start: number) => {
    const flows = sin(r.mul(wave).add(seed))
      .mul(0.28)
      .add(sin(r.mul(wave * 2.7).add(seed.mul(1.7))).mul(0.12));
    const breaks = jag(f(r.mul(wave * 0.3).add(seed.mul(0.37))))
      .mul(0.2)
      .add(jag(f(r.mul(wave * 0.83).add(seed.mul(0.71)))).mul(0.09));
    const turn = a
      .add(mix(flows, breaks, form))
      .mul(count / TURN)
      .add(count * 2);
    const reach = hash(mod(floor(turn), count).add(seed.mul(count)))
      .mul(0.5)
      .add(0.48);
    const side = abs(fract(turn).sub(0.5))
      .mul(TURN / count)
      .mul(r);
    const thin = f(reach.sub(r).max(0).mul(width).add(0.007));
    const on = step(r, reach).mul(step(start, r));
    return {
      line: within(f(side.sub(thin)), pixel).mul(on),
      beside: smoothstep(thin, thin.mul(4), side).oneMinus().mul(on),
    };
  };
  const main = arms(5, 8, 0.05, 0);
  const twigs = arms(11, 13, 0.03, 0.34);
  const heart = smoothstep(0.08, 0.24, r).oneMinus();
  const line = f(max(main.line, twigs.line));
  const beside = max(main.beside, twigs.beside.mul(0.6)).mul(0.55);
  const burnt = mix(float(0.06), float(1.15), line.mul(heart.oneMinus()));
  const cracked = mix(float(1.1), float(0.05), max(line, heart.mul(0.6)));
  put(f(max(max(line, heart.mul(0.9)), beside)), f(mix(burnt, cracked, form)));
}
