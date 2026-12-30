/** What enemies carry and what lies on the floor, in an outpost: the bodies of the Zones bring weapons of their own. */
import { resolveTileset } from '../../shared/tilesets';
import { createRng } from '../../sim/core';
import { layDrops, layItems } from '../../sim/debugFloorItems';
import { generateItem, type InventoryState } from '../../sim/items';
import type { DebugCommand } from '../../sim/world/actions';
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { exhibitPlace, exhibits } from '../view/level/exhibitFiles';
import { resolveLightWalls } from '../view/level/stations/lightWall';

const CARRIERS = ['standin', 'runner', 'enforcer', 'heretic'] as const;
const LOOSE = ['scrip', 'stim', 'tape', 'redaction'] as const;

export const carriedReviewFight = (id: Review['id']): readonly DebugCommand[] =>
  id === 'arsenal-carried'
    ? CARRIERS.map((kind) => ({ type: 'spawn_enemy', kind, count: 1, radius: 3 }))
    : [];

/** The walkable place from which the resting camera shows the hanging figure nearest to the middle of the picture. */
export function spotBeforeExhibit(sim: Sim, id: Review['id']): { x: number; z: number } | undefined {
  if (!id.startsWith('hanging-')) return;
  const tileset = resolveTileset(sim.level).id;
  const wall = resolveLightWalls(sim.level, tileset)[0];
  const name = exhibits[tileset];
  if (!wall || !name) throw Error('Missing hanging figure');
  const figure = exhibitPlace(name, wall);
  const [sin, cos] = [Math.sin(CAMERA.pitch), Math.cos(CAMERA.pitch)];
  const [ax, az] = [Math.sin(CAMERA.azimuth), Math.cos(CAMERA.azimuth)];
  let best: { x: number; z: number } | undefined;
  let least = Number.POSITIVE_INFINITY;
  for (let x = figure.x - 24; x < figure.x + 24; x += 0.5)
    for (let z = figure.z - 24; z < figure.z + 24; z += 0.5) {
      if (!walkable(sim.nav, x, z)) continue;
      if ((x - wall.x) * wall.nx + (z - wall.z) * wall.nz < 1) continue;
      // From the point the camera looks at to the figure: towards the camera on the floor, aside, up.
      const [dx, dy, dz] = [figure.x - x, figure.y - CAMERA.lookAtY, figure.z - z];
      const near = dx * ax + dz * az;
      const depth = CAMERA.distance - near * cos - dy * sin;
      if (depth < 4) continue;
      const off = Math.hypot((dx * az - dz * ax) / depth / 1.6, (dy * cos - near * sin) / depth);
      if (off < least) [best, least] = [{ x, z }, off];
    }
  return best;
}

/** Armour has no model of its own, so that every tier shows the case. */
export function layFloorReview(sim: Sim, inv: InventoryState | undefined, review: Review): void {
  if (review.id !== 'arsenal-floor') return;
  if (!inv) throw Error('Missing review inventory');
  const rng = createRng(review.seed);
  layItems(
    sim,
    ([1, 2, 3, 4, 5, 6] as const).map((tier) =>
      generateItem(rng, inv, { kind: 'head', tier, level: review.level }),
    ),
  );
  layDrops(
    sim,
    [...LOOSE, ...LOOSE].map((what) => ({ what, amount: 1, tier: 0, item: null })),
  );
}
