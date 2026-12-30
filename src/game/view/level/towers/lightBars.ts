/** Bars of light in pairs at equal distances on both sides of the straight way to the gate. */
import type { LevelLight } from '../../../../shared/worldVocab';
import { clearOfWalls, type Level } from '../../../../sim/level';
import type { ZonePalette } from '../harmony/zonePalettes';
import { type Disc, isOpen } from '../roots/sites';
import type { TowerRow } from './towerTable';

export interface LightBar {
  readonly x: number;
  readonly z: number;
  /** Which pair, counted from the gate. */
  readonly pair: number;
  readonly yaw: number;
}

const DIRECTIONS = 48;
/** Metres around a bar without wall or furniture, and pairs without which there are none at all. */
const FREE = 0.55;
const LEAST = 2;
/** Height in metres from which the first camera sees a bar past the walls. */
const SHOWN = 0.5;

export function placeBars(level: Level, row: TowerRow, taken: readonly Disc[]): LightBar[] {
  const spec = row.bars;
  if (!spec) return [];
  const things = [
    ...taken,
    ...level.props.map(({ x, z }) => ({ x, z, radius: 0.6 })),
    ...level.lights.map(({ x, z }) => ({ x, z, radius: 0.4 })),
  ];
  const free = (x: number, z: number) =>
    [0, 1, 2, 3, 4, 5].every((k) =>
      isOpen(level, x + Math.sin(k * 1.0472) * FREE, z + Math.cos(k * 1.0472) * FREE),
    ) && things.every((t) => Math.hypot(t.x - x, t.z - z) > t.radius + FREE / 2);
  let best: LightBar[] = [];
  for (let a = 0; a < DIRECTIONS; a++) {
    const yaw = (a / DIRECTIONS) * Math.PI * 2;
    const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
    const bars: LightBar[] = [];
    for (let pair = 0; pair < spec.pairs; pair++) {
      const d = spec.from + pair * spec.step;
      const [mx, mz] = [level.exit.x + sx * d, level.exit.z + sz * d];
      if (!isOpen(level, mx, mz)) break;
      const two = [-1, 1].map((side) => ({
        x: mx + sz * spec.aside * side,
        z: mz - sx * spec.aside * side,
        pair,
        yaw,
      }));
      // A pair is whole or not there. The others keep their places.
      if (two.every((b) => free(b.x, b.z) && clearOfWalls(level, b, SHOWN))) bars.push(...two);
    }
    if (bars.length > best.length) best = bars;
  }
  return best.length >= LEAST * 2 ? best : [];
}

/** The bars as lamps for the glow pools and the reflections in wet ground. They never become real lights. */
export function barLamps(bars: readonly LightBar[], row: TowerRow, palette: ZonePalette): LevelLight[] {
  const spec = row.bars;
  if (!spec) return [];
  return bars.map(({ x, z }) => ({
    kind: 'tube',
    x,
    y: spec.height * 0.6,
    z,
    color: palette[spec.hue],
    intensity: 0.8,
    radius: 3,
    flicker: 'steady',
    rot: 0,
  }));
}
