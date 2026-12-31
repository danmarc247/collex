/**
 * Steam vents: puffs rising from floor grates (foundry levels use any floor when grates are
 * scarce). Each vent cycles a column of soft puffs that rise, swell, lean with the wind and
 * thin out. Additive and faint, so lamps behind them bloom through. One draw call.
 */
import { attribute, float, fract, mx_noise_float, sin, vec2, vec3 } from 'three/tsl';
import { softDisc, sphericalBillboard } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import { hexToWorld } from '../../../../sim/core';
import { type Level, Surface, Tile } from '../../../../sim/level';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { type AirPart, NO_AIR } from './shafts';

const PUFFS = 10;

/** Deterministic vent cells. */
export function pickVents(level: Level, max: number): { x: number; z: number }[] {
  const grates: number[] = [];
  const floors: number[] = [];
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    if (level.surface[i] === Surface.GRATE) grates.push(i);
    else floors.push(i);
  }
  const pool = grates.length > 0 ? grates : level.theme === 'foundry' ? floors : [];
  const rng = viewRng(level.seed ^ 0x57ea);
  const out: { x: number; z: number }[] = [];
  const used = new Set<number>();
  for (let k = 0; k < max && used.size < pool.length; k++) {
    let pick = pool[Math.floor(rng() * pool.length)] ?? 0;
    let guard = 0;
    while (used.has(pick) && guard++ < 8) pick = pool[Math.floor(rng() * pool.length)] ?? 0;
    if (used.has(pick)) break;
    used.add(pick);
    const col = pick % level.w;
    const row = Math.floor(pick / level.w);
    out.push(hexToWorld(col, row));
  }
  return out;
}

/** A vent and the number that sets its rhythm. */
export interface SteamCell {
  readonly x: number;
  readonly z: number;
  readonly phase: number;
  readonly height?: number;
}

/** Shares the tier's particle budget between intact grates and damaged pipes. */
export function steamCells(
  level: Level,
  vents: number,
  outlets: readonly { x: number; z: number; height?: number }[] = [],
): SteamCell[] {
  if (vents <= 0) return [];
  const leaks = Math.min(outlets.length, Math.ceil(vents / 2));
  const cells: { x: number; z: number; height?: number }[] = pickVents(level, vents - leaks);
  cells.push(...outlets.slice(0, vents - cells.length));
  const rng = viewRng(level.seed ^ 0x5733);
  return cells.map(({ x, z, height }) => ({ x, z, height, phase: rng() }));
}

/** Vents breathe: radians a second, and how far two vents are apart. */
const BREATH = { rate: 0.9, spread: 40 } as const;
/** 0..1, how strongly a vent steams at time `t`. */
export const steamBreath = (t: number, phase: number): number =>
  Math.sin(t * BREATH.rate + phase * BREATH.spread) * 0.5 + 0.5;
/** Goes up by one each time a vent begins to swell again. */
export const steamBreathTurn = (t: number, phase: number): number =>
  Math.floor((t * BREATH.rate + phase * BREATH.spread + 0.9) / (2 * Math.PI));

export function createSteam(
  cells: readonly SteamCell[],
  u: LevelUniforms,
  /** 1 is a thin wisp. More makes the puffs denser and wider. */
  strength = 1,
): AirPart {
  if (cells.length === 0) return NO_AIR;
  const n = cells.length * PUFFS;
  const batch = new QuadBatch(n, [
    { name: 'aVent', size: 4 },
    { name: 'aBase', size: 1 },
  ]);
  cells.forEach((c, v) => {
    for (let p = 0; p < PUFFS; p++) {
      batch.set('aVent', v * PUFFS + p, c.x, c.z, p / PUFFS, c.phase);
      batch.set('aBase', v * PUFFS + p, c.height ?? 0.1);
    }
  });
  const a = attribute('aVent', 'vec4');
  const t = u.airTime;
  // A slow pulse of its own modulates the whole column, see `steamBreath`.
  const breath = sin(t.mul(BREATH.rate).add(a.w.mul(BREATH.spread)))
    .mul(0.5)
    .add(0.5);
  const ph = fract(a.z.add(t.mul(0.32)).add(a.w));
  const rise = ph.mul(2.6);
  const lean = vec2(WEATHER.wind.x, WEATHER.wind.z).mul(ph.mul(ph).mul(0.35));
  const centre = vec3(a.x.add(lean.x), rise.add(attribute('aBase', 'float')), a.y.add(lean.y));
  const size = ph.mul(1 + 0.35 * strength).add(0.3);
  const corner = cornerAttr();
  const mat = createAdditiveMaterial('steam');
  mat.positionNode = sphericalBillboard(centre, vec2(corner.x, corner.y.sub(0.5)), size);
  const shape = softDisc(vec2(corner.x.add(0.5), corner.y), 1.5);
  const puff = mx_noise_float(
    vec3(corner.x.mul(3), corner.y.mul(3).sub(t.mul(0.6)), a.w.mul(50).add(ph.mul(2))),
  )
    .mul(0.5)
    .add(0.55);
  const life = sin(ph.mul(Math.PI)).mul(float(1).sub(ph.mul(0.4)));
  mat.colorNode = vec3(0.55, 0.6, 0.66)
    .mul(shape)
    .mul(puff)
    .mul(life)
    .mul(breath.mul(0.6).add(0.4))
    .mul(WEATHER.steamGain * strength);
  const mesh = quadMesh(batch, mat, 'steam');
  mesh.renderOrder = 3;
  return {
    mesh,
    update() {},
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
