/** Review jump for the loose parts on the floor: beside the fullest corner the camera can look into. */

import { observeWorld } from '../../sim/observations';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { keepClear } from '../view/level/litter/keepClear';
import { litterRow } from '../view/level/litter/litterTable.data';
import { placeLitter } from '../view/level/litter/placeLitter';
import { createShownFrom } from '../view/level/shownFrom';
import { resolveTileset } from '../view/level/tilesets';

type Spot = { x: number; z: number };
/** Metres from the heap: near enough to see it, far enough not to stand in it. */
const NEAR = 2;
const FAR = 3.5;
/** Metres of open floor towards the camera: what a wall 3.2 m high hides at its angle. */
const OPEN = 2.7;
/** Metres from a lamp at which half of its light is left for the choice. */
const LAMP = 3;
/** Pieces this near count for a place, in metres. */
const VIEW = 6;

export function spotBesideLitter(sim: Sim, id: Review['id']): Spot | null {
  if (id !== 'floor-litter') return null;
  const { level, nav } = sim;
  const row = litterRow(resolveTileset(level).id);
  if (!row) return null;
  const { pieces, smudges } = placeLitter(level, row, keepClear(sim));
  const shownFrom = createShownFrom(1);
  const enemies = observeWorld(sim).enemies.map((e) => e.position);
  const open = { x: Math.sin(CAMERA.azimuth) * OPEN, z: Math.cos(CAMERA.azimuth) * OPEN };
  let best: Spot | null = null;
  let most = 0;
  for (const heap of smudges) {
    // No wall between the heap and the camera.
    if (!lineOfSight(nav, level, heap.x, heap.z, heap.x + open.x, heap.z + open.z)) continue;
    const near = pieces.filter((p) => Math.hypot(p.x - heap.x, p.z - heap.z) < VIEW);
    // A heap in the dark proves nothing.
    const light = level.lights.reduce(
      (sum, l) => sum + l.intensity / (1 + ((l.x - heap.x) ** 2 + (l.z - heap.z) ** 2) / LAMP ** 2),
      0,
    );
    if (near.length * light <= most) continue;
    for (let turn = 0; turn < 12; turn++) {
      const reach = turn % 2 ? NEAR : FAR;
      const spot = {
        x: heap.x + Math.cos((turn * Math.PI) / 6) * reach,
        z: heap.z + Math.sin((turn * Math.PI) / 6) * reach,
      };
      if (!walkable(nav, spot.x, spot.z)) continue;
      if (enemies.some((e) => Math.hypot(e.x - spot.x, e.z - spot.z) < 1)) continue;
      const seen = shownFrom(spot, near).length * light;
      if (seen <= most) continue;
      most = seen;
      best = spot;
    }
  }
  return best;
}
