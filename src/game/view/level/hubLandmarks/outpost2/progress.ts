/** What the diorama of Outpost II shows of Sector II. */
import type { Sim } from '../../../../../sim/world/sim';
import type { FoundryHubLandmarksRig } from '../types';

export function syncFoundryHub(
  rig: FoundryHubLandmarksRig | null,
  sim: Sim,
  dt: number,
  calm: boolean,
): void {
  if (!rig) return;
  const zones = sim.sector2Progress?.zones;
  const all = [zones?.sodium_lightbox, zones?.ferrofluid_forge, zones?.amber_dew];
  const cleared = all.filter((z) => z?.status === 'cleared' || z?.bossDefeated).length;
  rig.syncDiorama(cleared, Boolean(zones?.amber_dew?.bossDefeated), dt, calm);
}
