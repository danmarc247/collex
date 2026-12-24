/**
 * Computes the floor and wall set `forge_prism_crystal` of Polarized Prism (mood: style-refs/ref-38) into
 * public/assets/textures/: ruby crystal plates, blistered dark glass and a few edges that split the light into
 * turquoise and amber. `forge_prism_crystal_emissive` is the chevron mask of the walls.
 * Every pixel is computed here; no outside material is used. Same script, same bytes.
 *
 *   node scripts/forge-surface-prism-crystal.mjs [output folder]
 */
import path from 'node:path';
import sharp from 'sharp';
import {
  clamp,
  mix,
  Plane,
  rngFrom,
  SIZE,
  smooth,
  tileCells,
  tileFbm,
  tileNoise,
  writeSurface,
} from './lib/surface-forge.mjs';

const ID = 'forge_prism_crystal';
/** Metres covered by one repeat. */
const TILE = 3.2;
const out = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../public/assets/textures'));
const r = rngFrom(ID);

// Linear light.
const RUBY = [0.2, 0.012, 0.03];
const WINE = [0.075, 0.006, 0.026];
const GLASS = [0.011, 0.004, 0.007];
const RIM = [0.34, 0.09, 0.17];
const TURQUOISE = [0.03, 0.36, 0.33];
const AMBER = [0.42, 0.15, 0.025];
const mix3 = (a, b, t) => a.map((v, k) => mix(v, b[k], t));
/** Another random number from 0 to 1 for the same cell. */
const again = (id, k) => (id * 997 * k) % 1;

const bendU = tileFbm(r, 4, 3);
const bendV = tileFbm(r, 4, 3);
const plates = tileCells(r, 5);
const shards = tileCells(r, 13);
const blisters = tileCells(r, 44);
const glassAt = tileFbm(r, 3, 3);
const prismAt = tileNoise(r, 5);
const hueAt = tileNoise(r, 7);
const grain = tileFbm(r, 64, 3);

const color = Array.from({ length: SIZE * SIZE });
const rough = new Plane();
const height = new Plane().fill((u, v, i) => {
  const du = u + (bendU(u, v) - 0.5) * 0.11;
  const dv = v + (bendV(u, v) - 0.5) * 0.11;
  const plate = plates(du, dv);
  const shard = shards(du, dv);
  // Some plates are broken into shards. `edge` is the way to the rim, in parts of one repeat.
  const broken = again(plate.id, 3) < 0.4;
  const cell = broken ? shard : plate;
  const edge = Math.min((plate.b - plate.a) / 10, broken ? (shard.b - shard.a) / 26 : 1);
  const tone = again(cell.id, 5);
  const glass = smooth(0.56, 0.64, glassAt(u, v));

  // Growth lines spread from the middle of a plate.
  const rays =
    0.5 + 0.5 * Math.sin(Math.atan2(cell.dy, cell.dx) * Math.round(26 + tone * 20) + bendU(u, v) * 9);
  const growth = rays * smooth(0.12, 0.6, cell.a) * (again(cell.id, 7) > 0.45 ? 1 : 0.25);

  const b = blisters(du, dv);
  const blister = Math.sqrt(smooth(0, 0.7, b.b - b.a));
  const face = smooth(0, 0.007, edge);
  const tilt = cell.dx * (again(cell.id, 11) - 0.5) + cell.dy * (again(cell.id, 13) - 0.5);
  const top = face * (0.007 + tone * 0.004 + tilt * (broken ? 0.012 : 0.034)) + growth * 0.0009;
  const pool = 0.001 + blister * (0.003 + again(b.id, 3) * 0.004);

  const rim = smooth(0.0015, 0.004, edge) * (1 - smooth(0.005, 0.0105, edge)) * (1 - glass);
  const gap = (1 - smooth(0, 0.0028, edge)) * (1 - glass);
  const prism = smooth(0.62, 0.76, prismAt(u, v));
  const split = mix3(TURQUOISE, AMBER, smooth(0.42, 0.62, hueAt(u, v)));
  let c = mix3(WINE, RUBY, clamp(tone * 0.85 + growth * 0.3));
  c = mix3(c, GLASS, glass * (0.92 - 0.3 * blister * again(b.id, 5)));
  c = mix3(c, mix3(RIM, split, prism), rim * mix(0.42, 0.85, prism));
  c = mix3(c, GLASS, gap * 0.85);
  color[i] = c.map((x) => x * (0.9 + 0.2 * grain(u, v)));
  rough.px[i] = mix(0.3 + tone * 0.16 + growth * 0.1 + gap * 0.3, 0.2 + again(b.id, 7) * 0.12, glass);
  return mix(top, pool, glass) + grain(u, v) * 0.0003;
});

await writeSurface(ID, {
  tile: TILE,
  height,
  color: (_u, _v, i) => color[i],
  rough: (_u, _v, i) => rough.px[i],
  // Colours the reflections: ruby on the plates, turquoise and amber on the edges, almost none on the glass.
  metal: () => 0.85,
  out,
});

/** One chevron that ends inside the picture: white is full light, all four edges are black. */
const mask = Buffer.alloc(SIZE * SIZE * 3);
new Plane().fill((u, v, i) => {
  const x = Math.abs(u - 0.5);
  const y = 1 - v;
  // From its point at 0.82 each arm drops 1.9 for every 1 to the side.
  const d = Math.abs((0.82 - y - x * 1.9) / Math.hypot(1, 1.9));
  const core = 1 - smooth(0.02, 0.042, d);
  const halo = (1 - smooth(0.02, 0.13, d)) * 0.22;
  const inside = smooth(0.08, 0.34, y) * (1 - smooth(0.86, 0.96, y)) * (1 - smooth(0.36, 0.46, x));
  mask.fill(Math.round(Math.max(core, halo) * inside * 255), i * 3, i * 3 + 3);
  return 0;
});
const file = path.join(out, `${ID}_emissive.webp`);
const { size } = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 3 } })
  .webp({ quality: 80, effort: 5 })
  .toFile(file);
console.log(`${ID}_emissive: ${size} bytes`);
