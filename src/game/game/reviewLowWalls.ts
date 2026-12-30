/** Review jumps to a place where the near wall used to hide the fight, with a few attackers around. */

import { hexToWorld } from '../../sim/core';
import { type Level, Tile } from '../../sim/level';
import { noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { resolveTileset } from '../view/level/tilesets';
import { wallHeight } from '../view/level/walls/wallGeometry';
import { isBehindWall } from '../view/wallVisibility/sight';

/** The one-tile corridor across the view from Collex-p7dj (hex 046-030 of Sub-Deck Media). */
const REPORTED = { col: 46, row: 30 };
const AROUND = 2.5;

/** The place whose surroundings the near wall hides most, from the resting camera. */
function mostHidden(level: Level): { x: number; z: number } {
  const top = wallHeight(level, 0, 0, resolveTileset(level));
  const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
  const eyeY = CAMERA.lookAtY + Math.sin(CAMERA.pitch) * CAMERA.distance;
  let best = { ...level.start };
  let most = -1;
  for (let row = 3; row < level.h - 3; row++)
    for (let col = 3; col < level.w - 3; col++) {
      if (level.tiles[row * level.w + col] !== Tile.FLOOR) continue;
      const at = hexToWorld(col, row);
      const eye = {
        x: at.x + Math.sin(CAMERA.azimuth) * flat,
        y: eyeY,
        z: at.z + Math.cos(CAMERA.azimuth) * flat,
      };
      let hidden = 0;
      for (let r = row - 3; r <= row + 3; r++)
        for (let c = col - 3; c <= col + 3; c++) {
          const cell = hexToWorld(c, r);
          if (level.tiles[r * level.w + c] !== Tile.FLOOR) continue;
          if (Math.hypot(cell.x - at.x, cell.z - at.z) > AROUND) continue;
          if (isBehindWall(level, top, eye, cell.x, 0.05, cell.z)) hidden++;
        }
      if (hidden > most) [best, most] = [at, hidden];
    }
  return best;
}

/** null for other reviews. */
export function spotBehindWall(sim: Sim, id: Review['id']): { x: number; z: number } | null {
  if (!id.startsWith('low-walls')) return null;
  const { level } = sim;
  const spot =
    id === 'low-walls' && level.tiles[REPORTED.row * level.w + REPORTED.col] === Tile.FLOOR
      ? hexToWorld(REPORTED.col, REPORTED.row)
      : mostHidden(level);
  return { x: spot.x, z: spot.z };
}

/** Attackers around the hero, who already stands on the spot. */
export function prepareLowWallReview(sim: Sim, id: Review['id']): void {
  if (!id.startsWith('low-walls')) return;
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'standin', count: 4, radius: 2.5 },
    ],
  });
}
