import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT5_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector V — Signal Collapse
  hub_collapse: [
    ['crate', 'open_tray', 0.6],
    ['barrel', 'sump_drum', 1.05],
    ['barrel_red', 'fuel_cell', 0.55],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'mast_lamp', 1.9],
    ['rubble', 'cable_nest', 0.34],
  ],
  splintered_web: [
    ['crate', 'open_tray', 0.46],
    ['barrel', 'cell_stack', 1],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'shed_heap', 0.62],
    ['ac_unit', 'heat_exchanger', 1.02],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'work_lamp', 1.25],
    ['rubble', 'broken_barrier', 0.95],
  ],
  astrolabe_abyss: [
    ['crate', 'coil_carrier', 1.2],
    ['barrel', 'coolant_vessel', 1.1],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'waste_hopper', 0.95],
    ['ac_unit', 'coil_transformer', 1.02],
    ['terminal', 'dead_monitor', 0.95],
    ['floodlight_stand', 'work_lamp', 1.25],
    ['rubble', 'floor_drain', 0.11],
  ],
  synaptic_cortex: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'cell_stack', 1],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'coil_carrier', 1.2],
    ['ac_unit', 'pump_block', 0.76],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'mast_lamp', 1.9],
    ['rubble', 'cable_nest', 0.34],
  ],
  wet_room_finale: [
    ['crate', 'open_tray', 0.6],
    ['barrel', 'coolant_vessel', 1.05],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'shed_heap', 0.62],
    ['ac_unit', 'pipe_manifold', 1.32],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'mast_lamp', 2.2],
    ['rubble', 'fallen_duct', 0.46],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(5),
    props,
    loadedAtOrder,
    rosterModule: { ACT5_ENEMY_KINDS },
  };
}
