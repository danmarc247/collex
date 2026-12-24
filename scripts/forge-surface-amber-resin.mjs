/**
 * Computes the floor and wall set `forge_amber_resin` of Amber Dew (style-refs/ref-29) into public/assets/textures/:
 * espresso-black resin with shallow cavities, honey-gold drops of dew and round spore heads with radial filaments.
 * Every pixel is computed here; no outside material is used. Same script, same bytes.
 *
 *   node scripts/forge-surface-amber-resin.mjs
 */
import {
  clamp,
  linear,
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

/** Metres covered by one repeat. */
const TILE = 4;
const r = rngFrom('forge_amber_resin');

const swell = tileFbm(r, 5, 3);
const patch = tileFbm(r, 3, 3);
const grain = tileNoise(r, 340);
const bend = tileFbm(r, 7, 3);
const pits = tileCells(r, 13);

// Resin: a slow swell with rounded cavities.
const cavity = new Plane().fill((u, v) => {
  const du = (bend(u, v) - 0.5) * 0.07;
  const dv = (bend(v, u) - 0.5) * 0.07;
  const p = pits(u + du, v + dv);
  // Zero at the border to the next cell, so no edge is cut into the resin.
  return smooth(0, 0.55, p.b - p.a) * smooth(0.75, 0.15, p.a) * smooth(0.25, 0.7, p.id);
});
const height = new Plane().fill(
  (u, v, i) => 0.012 * swell(u, v) - 0.014 * cavity.px[i] + 0.0002 * grain(u, v),
);
/** How golden a pixel is (0 resin, 1 honey), and how much of that is thread instead of drop. */
const gold = new Plane();
const thread = new Plane();

/** A drop is a flat dome: dark in the middle, brighter towards its rim, as light gathers there. */
function drop(u, v, radius, light) {
  const metres = radius * TILE;
  const soft = 1.5 / SIZE;
  height.stamp(u, v, radius + soft, (du, dv, old) => {
    const d = Math.hypot(du, dv) / radius;
    return d >= 1 ? old : old + metres * 0.3 * Math.sqrt(1 - d * d);
  });
  gold.stamp(u, v, radius + soft, (du, dv, old) => {
    const long = Math.hypot(du, dv);
    const inside = 1 - smooth(radius - soft, radius + soft, long);
    const rim = 0.34 + 0.66 * smooth(0.25, 0.92, long / radius + (0.2 * dv) / radius);
    return mix(old, light * rim, inside);
  });
}
/** A spore head: filaments of different length around a small core, with a drop at some tips. */
function spore(u, v, reach, light) {
  const n = 44 + Math.floor(r() * 26);
  const rays = Array.from({ length: n }, (_, k) => ({
    a: ((k + (r() - 0.5) * 0.7) / n) * Math.PI * 2,
    long: reach * (0.35 + 0.65 * r()),
    curl: (r() - 0.5) * 0.7,
    light: light * (0.25 + 0.75 * r()),
  }));
  for (const ray of rays) {
    const steps = Math.ceil(ray.long * SIZE * 1.5);
    for (let s = Math.floor(steps * 0.1); s <= steps; s++) {
      const t = s / steps;
      const a = ray.a + ray.curl * t * t;
      const x = u + Math.cos(a) * ray.long * t;
      const y = v + Math.sin(a) * ray.long * t;
      const wide = mix(2, 1, t) / SIZE;
      const strong = ray.light * (1 - 0.55 * t);
      thread.stamp(x, y, wide * 1.6, (du, dv, old) =>
        Math.max(old, strong * (1 - smooth(wide * 0.5, wide * 1.6, Math.hypot(du, dv)))),
      );
    }
    if (r() < 0.3) {
      const a = ray.a + ray.curl;
      drop(u + Math.cos(a) * ray.long, v + Math.sin(a) * ray.long, (0.007 + 0.009 * r()) / TILE, light);
    }
  }
  drop(u, v, reach * 0.12, light * 0.8);
}

/** Points at least `apart` from each other, across the edges too. */
function scatter(count, apart, allow = () => 1) {
  const pts = [];
  const gap = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
  for (let n = 0; n < count * 40 && pts.length < count; n++) {
    const [u, v] = [r(), r()];
    if (r() < allow(u, v) && pts.every((p) => Math.hypot(gap(p[0], u), gap(p[1], v)) > apart))
      pts.push([u, v]);
  }
  return pts;
}
const dewy = (u, v) => smooth(0.36, 0.62, patch(u, v));
const heads = scatter(13, 0.16);
for (const [u, v] of heads) spore(u, v, (0.26 + 0.4 * r()) / TILE, 0.6 + 0.4 * r());
for (const [u, v] of scatter(780, 0.011, (x, y) => 0.05 + 0.95 * dewy(x, y) ** 2))
  drop(u, v, (0.013 + 0.055 * r() ** 3.5) / TILE, 0.15 + 0.85 * r() ** 2);

height.fill((_u, _v, i) => height.px[i] + 0.0016 * thread.px[i]);

const ESPRESSO = linear(0x130b06);
const PIT = linear(0x060302);
const STAIN = linear(0x261509);
const HONEY = linear(0xe39a2c);
const SPORE = linear(0xc99040);

await writeSurface('forge_amber_resin', {
  tile: TILE,
  height,
  color: (u, v, i) => {
    const shade = 0.8 + 0.4 * swell(u, v) + 0.1 * (grain(u, v) - 0.5);
    const stain = 0.75 * dewy(u, v);
    const g = clamp(gold.px[i]);
    const t = clamp(thread.px[i]);
    return ESPRESSO.map((c, k) => {
      const resin = mix(mix(c, STAIN[k], stain), PIT[k], 0.8 * cavity.px[i]) * shade;
      return mix(mix(resin, SPORE[k], t * 0.8), HONEY[k], g);
    });
  },
  // Wet drops, glossy cavities, satin resin, silky filaments.
  rough: (u, v, i) => {
    const resin = mix(0.66 + 0.16 * (swell(u, v) - 0.5) + 0.05 * grain(u, v), 0.4, cavity.px[i]);
    return mix(mix(resin, 0.5, clamp(thread.px[i])), 0.28, smooth(0.04, 0.2, gold.px[i]));
  },
});
