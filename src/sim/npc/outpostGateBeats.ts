/** What the gate operators of Outposts III to V say once their Sector is clear. At III and IV it signs the way on. */
import { getSectorModule } from '../content/registry';
import type { Sim } from '../world/sim';

export interface OutpostGateBeat {
  readonly id: string;
  readonly inkKnot: string;
  readonly sectorId: string;
  readonly requiredClearedZones: readonly string[];
}

const beat = (hub: number, zones: readonly string[]): OutpostGateBeat => ({
  id: `hub${hub}_gate_all_zones_clear`,
  inkKnot: `hub${hub}_ludo_all_zones_clear`,
  sectorId: `sector${hub}`,
  requiredClearedZones: zones,
});

/** By hub depth. Outpost II has its own table of beats. */
const BEATS: Readonly<Record<number, OutpostGateBeat>> = {
  2: beat(3, ['bloom_gallery', 'triptych_monolith', 'polarized_prism']),
  3: beat(4, ['white_void', 'schematic_vellum', 'frost_monolith']),
  4: beat(5, ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex']),
};

/** The talk that waits at the gate of this outpost, or null. */
export function nextOutpostGateBeat(
  sim: Sim,
  hubDepth: number,
  seen: ReadonlySet<string>,
): OutpostGateBeat | null {
  const next = BEATS[hubDepth];
  if (!next || seen.has(next.id)) return null;
  const cleared = getSectorModule(next.sectorId)?.getHudSummary(sim).clearedZones ?? [];
  return next.requiredClearedZones.every((id) => cleared.includes(id)) ? next : null;
}
