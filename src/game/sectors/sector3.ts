import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT3_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector III — Gallery & Optic
  hub_gallery: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'cell_stack', 1],
    ['barrel_red', 'grit_b2_oil_drum_cluster', 1.05],
    ['dumpster', 'open_locker', 1.4],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'mast_lamp', 1.9],
    ['rubble', 'cable_nest', 0.34],
  ],
  bloom_gallery: [
    ['crate', 'strapped_pods', 1.3],
    ['barrel', 'cell_stack', 1],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'gutted_rack', 1.45],
    ['ac_unit', 'heat_exchanger', 1.1],
    ['terminal', 'dead_monitor', 0.95],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'floor_drain', 0.11],
  ],
  triptych_monolith: [
    ['crate', 'strapped_pods', 1.32],
    ['barrel', 'coolant_vessel', 1.05],
    ['barrel_red', 'gas_sled', 1.38],
    ['dumpster', 'gutted_rack', 1.45],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'dead_monitor', 0.95],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'broken_barrier', 0.95],
  ],
  polarized_prism: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'coolant_vessel', 1.1],
    ['barrel_red', 'gas_sled', 1.38],
    ['dumpster', 'waste_hopper', 0.95],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'coil_transformer', 1.04],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'cable_nest', 0.28],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(3),
    props,
    loadedAtOrder,
    rosterModule: { ACT3_ENEMY_KINDS },
  };
}
