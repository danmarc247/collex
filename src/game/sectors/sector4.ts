import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT4_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector IV — Blueprint & Bleached Space
  hub_bleach: [
    ['crate', 'open_tray', 0.46],
    ['barrel', 'cell_stack', 1],
    ['barrel_red', 'fuel_cell', 0.62],
    ['dumpster', 'gutted_rack', 1.45],
    ['ac_unit', 'pipe_manifold', 1.32],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'cowl_lamp', 1.4],
    ['rubble', 'fallen_duct', 0.46],
  ],
  white_void: [
    ['crate', 'strapped_pods', 1.3],
    ['barrel', 'coolant_vessel', 1.05],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'waste_hopper', 0.95],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'signal_post', 1.1],
    ['floodlight_stand', 'tube_lamp', 1.5],
    ['rubble', 'cable_nest', 0.34],
  ],
  schematic_vellum: [
    ['crate', 'gutted_rack', 1.45],
    ['barrel', 'coolant_vessel', 1.1],
    ['barrel_red', 'burst_main', 0.92],
    ['dumpster', 'open_locker', 1.4],
    ['ac_unit', 'switch_housing', 1.15],
    ['terminal', 'coil_transformer', 1.02],
    ['floodlight_stand', 'tube_lamp', 1.5],
    ['rubble', 'broken_barrier', 0.92],
  ],
  frost_monolith: [
    ['crate', 'transit_case', 0.64],
    ['barrel', 'sump_drum', 1.05],
    ['barrel_red', 'pressure_flask', 0.95],
    ['dumpster', 'open_locker', 1.4],
    ['ac_unit', 'heat_exchanger', 1.02],
    ['terminal', 'relay_column', 1.25],
    ['floodlight_stand', 'work_lamp', 1.25],
    ['rubble', 'cable_nest', 0.34],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(4),
    props,
    loadedAtOrder,
    rosterModule: { ACT4_ENEMY_KINDS },
  };
}
