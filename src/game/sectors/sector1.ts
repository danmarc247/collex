import { getSectorManifest } from '../../engine/sectors/manifests';
import { SECTOR1_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector I — Surface & Sub-Deck
  projection_sanctuary: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'grit_b2_oil_drum_cluster', 1.05],
    ['barrel_red', 'fuel_cell', 0.55],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25],
    ['floodlight_stand', 'mast_lamp', 1.9],
    ['rubble', 'grit_b2_rebar_barricade', 0.95],
  ],
  corroded_noir: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'sump_drum', 1.05],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'grit_noir_sump_pump', 1.18],
    ['ac_unit', 'grit_noir_conduit_junction', 1.08],
    ['terminal', 'grit_noir_callbox', 1.28],
    ['floodlight_stand', 'work_lamp', 1.25],
    ['rubble', 'grit_b2_rebar_barricade', 0.92],
  ],
  subdeck_media: [
    ['crate', 'strapped_pods', 1.3],
    ['barrel', 'coolant_vessel', 1.05],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'shed_heap', 0.62],
    ['ac_unit', 'pipe_manifold', 1.32],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'fallen_duct', 0.46],
  ],
  cyanotype_vault: [
    ['crate', 'coil_carrier', 1.2],
    ['barrel', 'sump_drum', 1.05],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'open_locker', 1.4],
    ['ac_unit', 'coil_transformer', 1.02],
    ['terminal', 'dead_monitor', 0.95],
    ['floodlight_stand', 'tube_lamp', 1.5],
    ['rubble', 'broken_barrier', 0.92],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(1),
    props,
    loadedAtOrder,
    rosterModule: { SECTOR1_ENEMY_KINDS },
  };
}
