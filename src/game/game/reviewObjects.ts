/** Review jumps for furniture and landmarks: the lit spot from which the camera shows most kinds of them. */
import { readGalleryRuntime } from '../../sim/systems';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { fieldFurniture } from '../view/level/props/fieldFurniture';
import { createShownFrom } from '../view/level/shownFrom';
import { resolveLandmarkPlacement } from '../view/level/stations/landmarkAnchor';

type Spot = { x: number; z: number };
const SPOTS = {
  /** Metres from an object, and turns around it. */
  away: [2, 3.2],
  turns: 8,
  /** Metres of open floor towards the camera: what a wall 3.2 m high hides at its angle. */
  open: 2.7,
  /** Metres from a lamp at which half of its light is left for the choice. */
  lamp: 4,
  /** Metres kept from the beams of the prism arena. */
  beam: 2.5,
} as const;
/** What the first of a kind counts, and each further one. */
const WORTH = { landmark: 5, model: 3, kit: 1.5, again: 0.2 } as const;

const isObjectReview = (id: Review['id']): boolean => id.startsWith('objects-');

/** Points along the beams of the prism arena, two per metre. */
function beamPoints(sim: Sim): Spot[] {
  return (readGalleryRuntime(sim)?.laserPrism?.beams ?? []).flatMap(({ start, end }) => {
    const n = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) * 2);
    return Array.from({ length: n + 1 }, (_, i) => ({
      x: start.x + ((end.x - start.x) * i) / n,
      z: start.z + ((end.z - start.z) * i) / n,
    }));
  });
}

export function spotAmongObjects(sim: Sim, id: Review['id']): Spot | undefined {
  if (!isObjectReview(id)) return;
  const { level, nav } = sim;
  const landmark = resolveLandmarkPlacement(level);
  const all: (Spot & { readonly kind: string; readonly worth: number })[] = level.props.map((p) => ({
    x: p.x,
    z: p.z,
    kind: p.kind,
    worth: fieldFurniture.has(p.kind) ? WORTH.kit : WORTH.model,
  }));
  if (landmark) all.push({ x: landmark.x, z: landmark.z, kind: 'landmark', worth: WORTH.landmark });
  const open = { x: Math.sin(CAMERA.azimuth) * SPOTS.open, z: Math.cos(CAMERA.azimuth) * SPOTS.open };
  // No wall between the object and the camera, and none between the hero and the camera.
  const clear = (p: Spot, from: number) =>
    lineOfSight(nav, level, p.x + open.x * from, p.z + open.z * from, p.x + open.x, p.z + open.z);
  const places = all.filter((p) => clear(p, 0.4));
  const beams = beamPoints(sim);
  const shownFrom = createShownFrom(1);
  const lightAt = (s: Spot) =>
    level.lights.reduce(
      (sum, l) => sum + l.intensity / (1 + ((l.x - s.x) ** 2 + (l.z - s.z) ** 2) / SPOTS.lamp ** 2),
      0,
    );
  const lit = new Map(places.map((p) => [p, Math.sqrt(lightAt(p))]));
  let best: Spot | undefined;
  let most = 0;
  for (const from of places)
    for (const far of SPOTS.away)
      for (let turn = 0; turn < SPOTS.turns; turn++) {
        const angle = (turn / SPOTS.turns) * Math.PI * 2;
        const spot = { x: from.x + Math.cos(angle) * far, z: from.z + Math.sin(angle) * far };
        if (!walkable(nav, spot.x, spot.z) || !clear(spot, 0)) continue;
        if (beams.some((b) => Math.hypot(b.x - spot.x, b.z - spot.z) < SPOTS.beam)) continue;
        const seen = new Set<string>();
        let worth = 0;
        for (const p of shownFrom(spot, places)) {
          worth += p.worth * (lit.get(p) ?? 0) * (seen.has(p.kind) ? WORTH.again : 1);
          seen.add(p.kind);
        }
        if (worth <= most) continue;
        most = worth;
        best = spot;
      }
  return best;
}
