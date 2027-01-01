import type { Entity, World } from 'koota';
import { hexWorldBounds } from '../../core';
import { ENEMY } from '../../tuning';
import { Position } from '../../world/traits';
import type { Target } from '../attackTurns';
import { moveEnemy } from '../collide';
import type { SimInternal } from '../internal';
import type { EnemyColumns } from './columns';

const SEP_CELL = 2.5;
const scratchPos = { x: 0, z: 0 };

function createBuffers(capacity: number) {
  return {
    xs: new Float64Array(capacity),
    zs: new Float64Array(capacity),
    rs: new Float64Array(capacity),
    pushX: new Float64Array(capacity),
    pushZ: new Float64Array(capacity),
    next: new Int32Array(capacity),
    touched: new Int32Array(capacity),
    touchedCount: 0,
    head: new Int32Array(0),
  };
}

type SeparationBuffers = ReturnType<typeof createBuffers>;
const buffers = new WeakMap<World, SeparationBuffers>();

/** Each world keeps its own high-water capacity while floors and crowd sizes change. */
export function separationFor(world: World, count: number): SeparationBuffers {
  const previous = buffers.get(world);
  if (previous && previous.xs.length >= count) return previous;
  const current = createBuffers(Math.max(count, previous ? previous.xs.length * 2 : 256));
  buffers.set(world, current);
  return current;
}

/** Pushes overlapping bodies apart (spatial hash, linear in the number of bodies). */
export function separate(
  sim: SimInternal,
  list: readonly Entity[],
  n: number,
  player: Target | null,
  scratch: SeparationBuffers,
  columns?: EnemyColumns,
): void {
  const { xs, zs, rs, pushX, pushZ, next, touched } = scratch;
  const { worldW, worldH } = hexWorldBounds(sim.nav.w, sim.nav.h);
  const gw = Math.ceil(worldW / SEP_CELL) + 1;
  const gh = Math.ceil(worldH / SEP_CELL) + 1;
  const cells = gw * gh;

  if (scratch.head.length < cells) {
    scratch.head = new Int32Array(cells);
    scratch.head.fill(-1);
    scratch.touchedCount = 0;
  } else if (n === 0) {
    scratch.head.fill(-1);
    scratch.touchedCount = 0;
    return;
  } else if (scratch.touchedCount > 0) {
    const head = scratch.head;
    for (let k = 0; k < scratch.touchedCount; k++) head[touched[k] as number] = -1;
    scratch.touchedCount = 0;
  }
  if (n === 0) return;
  const head = scratch.head;
  let touchedCount = 0;
  const gw1 = gw - 1;
  const gh1 = gh - 1;
  for (let i = 0; i < n; i++) {
    pushX[i] = 0;
    pushZ[i] = 0;
    let cx = Math.floor((xs[i] as number) / SEP_CELL);
    if (cx < 0) cx = 0;
    else if (cx > gw1) cx = gw1;
    let cz = Math.floor((zs[i] as number) / SEP_CELL);
    if (cz < 0) cz = 0;
    else if (cz > gh1) cz = gh1;
    const c = cz * gw + cx;
    const prev = head[c] as number;
    if (prev === -1) touched[touchedCount++] = c;
    next[i] = prev;
    head[c] = i;
  }
  scratch.touchedCount = touchedCount;
  for (let i = 0; i < n; i++) {
    const x = xs[i] as number;
    const z = zs[i] as number;
    const ri = rs[i] as number;
    let cx = Math.floor(x / SEP_CELL);
    if (cx < 0) cx = 0;
    else if (cx > gw1) cx = gw1;
    let cz = Math.floor(z / SEP_CELL);
    if (cz < 0) cz = 0;
    else if (cz > gh1) cz = gh1;
    for (let oz = -1; oz <= 1; oz++) {
      const zz = cz + oz;
      if (zz < 0 || zz >= gh) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const xx = cx + ox;
        if (xx < 0 || xx >= gw) continue;
        for (let j = head[zz * gw + xx] as number; j !== -1; j = next[j] as number) {
          if (j <= i) continue;
          const rj = rs[j] as number;
          const ddx = (xs[j] as number) - x;
          const ddz = (zs[j] as number) - z;
          const min = ri + rj;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 >= min * min) continue;
          const rawD = Math.sqrt(d2);
          let d = rawD;
          let ux = ddx;
          let uz = ddz;
          if (d < 1e-6) {
            // Same spot: split along a fixed direction by index.
            ux = j % 2 === 0 ? 1 : -1;
            uz = 0;
            d = 1;
          }
          const over = (min - rawD) * 0.5 * ENEMY.separation;
          const mi = ri * ri;
          const mj = rj * rj;
          const wi = mj / (mi + mj);
          const wj = mi / (mi + mj);
          pushX[i] = (pushX[i] as number) - (ux / d) * over * 2 * wi;
          pushZ[i] = (pushZ[i] as number) - (uz / d) * over * 2 * wi;
          pushX[j] = (pushX[j] as number) + (ux / d) * over * 2 * wj;
          pushZ[j] = (pushZ[j] as number) + (uz / d) * over * 2 * wj;
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const px = pushX[i] as number;
    const pz = pushZ[i] as number;
    const ri = rs[i] as number;
    const xi = xs[i] as number;
    const zi = zs[i] as number;
    const hasPush = px !== 0 || pz !== 0;
    if (!hasPush) {
      if (!player) continue;
      const ddx = xi - player.x;
      const ddz = zi - player.z;
      const min = ri + player.r;
      if (ddx * ddx + ddz * ddz >= min * min) continue;
    }
    scratchPos.x = xi;
    scratchPos.z = zi;
    let moved = false;
    if (hasPush) {
      // Clamp so a crowd cannot fling a body through a wall in one step.
      const len = Math.hypot(px, pz);
      const k = len > 0.3 ? 0.3 / len : 1;
      moveEnemy(sim.nav, scratchPos, px * k, pz * k, ri);
      moved = true;
    }
    if (player) {
      const ddx = scratchPos.x - player.x;
      const ddz = scratchPos.z - player.z;
      const min = ri + player.r;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < min * min) {
        let ux = ddx;
        let uz = ddz;
        const distance = Math.sqrt(d2);
        let d = distance;
        if (d < 1e-6) {
          ux = i % 2 === 0 ? 1 : -1;
          uz = 0;
          d = 1;
        }
        const push = min - distance;
        moveEnemy(sim.nav, scratchPos, (ux / d) * push, (uz / d) * push, ri);
        moved = true;
      }
    }
    if (moved) {
      const e = list[i] as Entity;
      if (columns) {
        const row = (e as number) & 0xfffff;
        columns.position.x[row] = scratchPos.x;
        columns.position.z[row] = scratchPos.z;
      } else {
        e.set(Position, scratchPos);
      }
    }
  }
}
