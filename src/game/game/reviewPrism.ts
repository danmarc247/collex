import { hexToWorld } from '../../sim/core';
import { observeWorld } from '../../sim/observations';
import { readGalleryRuntime } from '../../sim/systems';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { createCameraRig } from '../camera';
import { createShownFrom } from '../view/level/shownFrom';

type Spot = { x: number; z: number };
/** Metres between the hero and the nearest beam: in view, and out of its way while the prism turns. */
const NEAR = 3.5;
const FAR = 6;
/** Open floor between the hero and the camera, in metres, so that no wall hides the hero. */
const OPEN = 6;

const away = (from: Spot, all: readonly Spot[]) =>
  Math.min(...all.map((p) => Math.hypot(p.x - from.x, p.z - from.z)));

/** Direction from the hero to the play camera on the floor. */
function towardsCamera(): Spot {
  const rig = createCameraRig(16 / 9);
  rig.snap(0, 0);
  rig.update({ x: 0, z: 0 }, null, 1 / 60, 0);
  const { x, z } = rig.camera.position;
  rig.dispose();
  const length = Math.hypot(x, z);
  return { x: x / length, z: z / length };
}

/** Before a ruby beam of the prism arena that can be walked into, as far from the enemies as possible. */
export function spotBeforeBeam(sim: Sim): Spot {
  const { level, nav } = sim;
  const beams = readGalleryRuntime(sim)?.laserPrism?.beams ?? [];
  // One point per half metre of beam.
  const points = beams.flatMap(({ start, end }) => {
    const n = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) * 2);
    return Array.from({ length: n + 1 }, (_, i) => ({
      x: start.x + ((end.x - start.x) * i) / n,
      z: start.z + ((end.z - start.z) * i) / n,
    }));
  });
  const enemies = observeWorld(sim).enemies.map((e) => e.position);
  const shownFrom = createShownFrom(1);
  const camera = towardsCamera();
  const sees = (a: Spot, b: Spot) => lineOfSight(nav, level, a.x, a.z, b.x, b.z);
  let best: Spot | null = null;
  let clear = -1;
  for (let cell = 0; cell < nav.walk.length; cell++) {
    if (!nav.walk[cell]) continue;
    const { x, z } = hexToWorld(cell % nav.w, Math.floor(cell / nav.w));
    const spot = { x, z };
    const beam = away(spot, points);
    if (beam < NEAR || beam > FAR) continue;
    const room = away(spot, enemies);
    if (room <= clear) continue;
    if (!sees(spot, { x: x + camera.x * OPEN, z: z + camera.z * OPEN })) continue;
    const near = points.filter((p) => Math.hypot(p.x - x, p.z - z) <= FAR && walkable(nav, p.x, p.z));
    if (!shownFrom(spot, near).some((p) => sees(spot, p))) continue;
    clear = room;
    best = spot;
  }
  if (!best) throw Error('Missing review beam');
  return best;
}
