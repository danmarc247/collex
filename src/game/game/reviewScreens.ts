/** Where the hero stands to look at the live terminals or the recorded apparition of an Outpost. */
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { recordingSpot } from '../view/recording';
import type { Spot } from './reviewScenes';

/** Metres before the sign and to its side, so that the hero does not cover it. */
const VIEW = { ahead: 3.4, side: 1.6 } as const;

function spotBeforeRecording(sim: Sim): Spot {
  const rec = recordingSpot(sim);
  if (!rec) throw Error('Missing review recording booth');
  const clearToCamera = (x: number, z: number): boolean =>
    walkable(sim.nav, x, z) &&
    walkable(sim.nav, x + 1.5, z + 1.5) &&
    walkable(sim.nav, x + 2.5, z + 2.5) &&
    sim.level.lights.every(
      (l) => (l.kind !== 'sign' && l.kind !== 'crt') || Math.hypot(l.x - x, l.z - z) > 1.5,
    );
  // Stand out on the open floor towards the room centre so no south-west wall covers the hero or K-03.
  for (const [dx, dz] of [
    [2.0, -1.5],
    [2.4, -0.8],
    [1.6, -2.0],
    [-1.6, 1.7],
  ] as const) {
    const at = { x: rec.x + dx, z: rec.z + dz };
    if (clearToCamera(at.x, at.z)) return at;
  }
  for (const [dx, dz] of [
    [2.0, -1.5],
    [-1.6, 1.7],
  ] as const) {
    const at = { x: rec.x + dx, z: rec.z + dz };
    if (walkable(sim.nav, at.x, at.z)) return at;
  }
  return { x: rec.x, z: rec.z };
}

/** Before the sign that turns its face to the camera and has most other terminals round it. null for other reviews. */
export function spotBeforeTerminal(sim: Sim, id: Review['id']): Spot | null {
  if (id === 'recorded-apparition') return spotBeforeRecording(sim);
  if (id !== 'live-terminals') return null;
  const terminals = sim.level.lights.filter((l) => l.kind === 'sign' || l.kind === 'crt');
  const near = (a: Spot) => terminals.filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < 9).length;
  const signs = terminals.filter((l) => l.kind === 'sign' && l.rot < 2).sort((a, b) => near(b) - near(a));
  for (const sign of signs) {
    const turn = (sign.rot * Math.PI) / 2;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    for (const side of [VIEW.side, -VIEW.side]) {
      const at = {
        x: sign.x + sin * VIEW.ahead + cos * side,
        z: sign.z + cos * VIEW.ahead - sin * side,
      };
      if (walkable(sim.nav, at.x, at.z)) return at;
    }
  }
  throw Error('Missing review terminal');
}
