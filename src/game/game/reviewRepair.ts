/** Review jumps to the broken details of the outposts: one repair in hand, standing in front of the site. */
import { applyRepairs, readRepair } from '../../sim/systems';
import { cellAt } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';

/** Close enough for the interact key, far enough to see the site past the hero. */
const DISTANCE = 1.7;

export function prepareRepairReview(sim: Sim): { x: number; z: number } {
  applyRepairs(sim, { unspent: 1, done: [] });
  const site = readRepair(sim);
  if (!site) throw Error('Missing review site');
  // From the side the camera looks from, then round the site.
  for (let i = 0; i < 24; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 12;
    const spot = { x: site.x + Math.sin(angle) * DISTANCE, z: site.z + Math.cos(angle) * DISTANCE };
    if (sim.nav.walk[cellAt(sim.nav, spot.x, spot.z)] === 1) return spot;
  }
  throw Error('No room at the review site');
}
