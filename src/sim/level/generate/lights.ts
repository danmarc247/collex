import type { Rng } from '../../core';
import { round2 } from '../../math/rounding';
import { DIR4, type LevelBuilder } from '../builder';
import { roomCellsMode } from '../scatter';
import { type LevelLight, Tile } from '../schema';
import {
  CORRIDOR_LIGHT_STEP,
  FLICKER_WEIGHTS,
  LIGHT_RECIPES,
  MAX_LIGHTS,
  PALETTE,
  type SectorParams,
} from '../tuning';
import type { GenRoom, Segment } from './layout';

// ---------------------------------------------------------------- lights

function pickFlicker(rng: Rng): LevelLight['flicker'] {
  return rng.weighted(FLICKER_WEIGHTS, ([, w]) => w)[0];
}

const WALL_MOUNTED = new Set<LevelLight['kind']>(['tube', 'sign', 'crt', 'emergency']);

function makeLight(b: LevelBuilder, kind: LevelLight['kind'], x: number, y: number, rng: Rng): LevelLight {
  const r = LIGHT_RECIPES[kind];
  let lx = x + 0.5;
  let lz = y + 0.5;
  let rot = 0;
  if (WALL_MOUNTED.has(kind)) {
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = DIR4[k] as readonly [number, number];
      if (b.tile(x + dx, y + dy) === Tile.WALL) {
        lx += dx * 0.35;
        lz += dy * 0.35;
        rot = k % 2 === 0 ? 0 : 1;
        break;
      }
    }
  }
  return {
    kind,
    x: round2(lx),
    y: round2(rng.range(r.y[0], r.y[1])),
    z: round2(lz),
    color: PALETTE[rng.pick(r.colors)],
    intensity: round2(rng.range(r.intensity[0], r.intensity[1])),
    radius: round2(rng.range(r.radius[0], r.radius[1])),
    flicker: pickFlicker(rng),
    rot,
  };
}

export function light(b: LevelBuilder, rooms: GenRoom[], segments: Segment[], p: SectorParams, rng: Rng) {
  const w = b.w;
  const used = new Uint8Array(w * b.h);
  for (const l of b.lights) used[Math.floor(l.z) * w + Math.floor(l.x)] = 1;
  const tooClose = (x: number, y: number, d: number) => {
    const cx = x + 0.5;
    const cz = y + 0.5;
    for (let i = 0; i < b.lights.length; i++) {
      const l = b.lights[i] as LevelLight;
      if (Math.abs(l.x - cx) < d && Math.abs(l.z - cz) < d) return true;
    }
    return false;
  };
  for (const room of rooms) {
    if (b.lights.length >= MAX_LIGHTS) return;
    const area = room.w * room.h;
    const have = room.template ? room.template.lights.length : 0;
    const n = Math.min(4, Math.max(1, Math.round(area / 45) + rng.int(0, 1))) - have;
    for (let k = 0; k < n && b.lights.length < MAX_LIGHTS; k++) {
      let kind = rng.pick(room.style.lights);
      // A light may use an existing barrel, but must never add a prop from the lights stream.
      if (kind === 'barrel_fire') {
        const barrel = b.props.find(
          (p) =>
            p.kind === 'barrel' &&
            p.x >= room.x &&
            p.x < room.x + room.w &&
            p.z >= room.y &&
            p.z < room.y + room.h &&
            !used[Math.floor(p.z) * w + Math.floor(p.x)],
        );
        if (barrel) {
          const x = Math.floor(barrel.x),
            y = Math.floor(barrel.z);
          used[y * w + x] = 1;
          b.lights.push(makeLight(b, kind, x, y, rng));
          continue;
        }
        kind = 'sodium';
      }
      const wallMounted = WALL_MOUNTED.has(kind);
      const cells = rng.shuffle(roomCellsMode(b, room, wallMounted ? 'wall' : 'inner'));
      let cell = cells[0];
      for (let c = 0; c < cells.length; c++) {
        const pt = cells[c] as [number, number];
        if (!used[pt[1] * w + pt[0]] && !tooClose(pt[0], pt[1], 3.5)) {
          cell = pt;
          break;
        }
      }
      if (!cell) continue;
      const [x, y] = cell;
      used[y * w + x] = 1;
      b.lights.push(makeLight(b, kind, x, y, rng));
    }
  }
  for (const s of segments) {
    const len = s.horizontal ? s.w : s.h;
    for (let d = 3; d < len - 1 && b.lights.length < MAX_LIGHTS; d += CORRIDOR_LIGHT_STEP) {
      // light on the edge of the lane, next to its wall where there is one
      const x = s.horizontal ? s.x + d : s.x;
      const y = s.horizontal ? s.y : s.y + d;
      if (!b.isFloor(x, y) || (b.roomOf[y * w + x] ?? -1) >= 0 || tooClose(x, y, 4)) continue;
      b.lights.push(makeLight(b, rng.pick(p.corridorLights), x, y, rng));
    }
  }
}
