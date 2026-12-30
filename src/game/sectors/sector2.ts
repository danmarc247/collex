import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT2_ENEMY_KINDS } from '../../sim/enemies';
import { ACT2_FOUNDRY_ZONE_IDS } from '../../sim/systems';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector II — Foundry & Ferrofluid
  hub_foundry: [
    ['crate', 'open_tray', 0.6],
    ['barrel', 'grit_b2_oil_drum_cluster', 1.05],
    ['barrel_red', 'fuel_cell', 0.55],
    ['dumpster', 'grit_b2_breaker_cabinet', 1.25],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'mast_lamp', 1.9],
    ['rubble', 'fallen_duct', 0.46],
  ],
  sodium_lightbox: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'coolant_vessel', 1.05],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'strapped_pods', 1.32],
    ['ac_unit', 'heat_exchanger', 1.1],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'work_lamp', 1.25],
    ['rubble', 'cable_nest', 0.34],
  ],
  ferrofluid_forge: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'sump_drum', 1.05],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'gutted_rack', 1.45],
    ['ac_unit', 'pipe_manifold', 1.32],
    ['terminal', 'coil_transformer', 1.04],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'cable_nest', 0.34],
  ],
  amber_dew: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'coolant_vessel', 1.1],
    ['barrel_red', 'gas_sled', 1.38],
    ['dumpster', 'waste_hopper', 0.95],
    ['ac_unit', 'pipe_manifold', 1.32],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'tube_lamp', 1.5],
    ['rubble', 'cable_nest', 0.34],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(2),
    props,
    loadedAtOrder,
    rosterModule: { ACT2_ENEMY_KINDS },
    hazardsModule: { ACT2_FOUNDRY_ZONE_IDS },
  };
}
