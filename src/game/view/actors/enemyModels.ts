/**
 * Biome-Matched Enemy GLB Registry for Collex.
 * Catalogs all 17 enemy GLBs and provides pure biome-matched selectors.
 */
import type { EnemyKind } from '../../../sim/level/schema';
import type { TilesetId } from '../level/tilesets';

export type EnemyRole = 'standin' | 'runner' | 'enforcer' | 'heretic' | 'drone';

export interface EnemyArchtype {
  readonly filename: string;
  readonly path: string;
  readonly refTag: string;
  readonly role: EnemyRole;
  readonly targetHeight: number; // in meters
}

export const ENEMY_ARCHETYPE_GLBS: Record<string, EnemyArchtype> = {
  bio_plated_berserker: {
    filename: 'bio_plated_berserker.glb',
    path: '/assets/enemies/bio_plated_berserker.glb',
    refTag: 'ref-29',
    role: 'enforcer',
    targetHeight: 1.9,
  },
  chitin_visor_stalker: {
    filename: 'chitin_visor_stalker.glb',
    path: '/assets/enemies/chitin_visor_stalker.glb',
    refTag: 'ref-14',
    role: 'runner',
    targetHeight: 1.75,
  },
  chrome_mylar_tripod: {
    filename: 'chrome_mylar_tripod.glb',
    path: '/assets/enemies/chrome_mylar_tripod.glb',
    refTag: 'ref-36',
    role: 'drone',
    targetHeight: 1.6,
  },
  cortex_walker: {
    filename: 'cortex_walker.glb',
    path: '/assets/enemies/cortex_walker.glb',
    refTag: 'ref-27',
    role: 'standin',
    targetHeight: 1.8,
  },
  crimson_thread_mannequin: {
    filename: 'crimson_thread_mannequin.glb',
    path: '/assets/enemies/crimson_thread_mannequin.glb',
    refTag: 'ref-19',
    role: 'standin',
    targetHeight: 1.85,
  },
  crt_goggle_automaton: {
    filename: 'crt_goggle_automaton.glb',
    path: '/assets/enemies/crt_goggle_automaton.glb',
    refTag: 'ref-09',
    role: 'standin',
    targetHeight: 1.7,
  },
  cyber_skull_husk: {
    filename: 'cyber_skull_husk.glb',
    path: '/assets/enemies/cyber_skull_husk.glb',
    refTag: 'ref-05',
    role: 'heretic',
    targetHeight: 1.75,
  },
  four_armed_enforcer: {
    filename: 'four_armed_enforcer.glb',
    path: '/assets/enemies/four_armed_enforcer.glb',
    refTag: 'ref-12',
    role: 'enforcer',
    targetHeight: 2.1,
  },
  head_tank_trooper: {
    filename: 'head_tank_trooper.glb',
    path: '/assets/enemies/head_tank_trooper.glb',
    refTag: 'ref-21',
    role: 'enforcer',
    targetHeight: 1.95,
  },
  hex_dome_trooper: {
    filename: 'hex_dome_trooper.glb',
    path: '/assets/enemies/hex_dome_trooper.glb',
    refTag: 'ref-18',
    role: 'enforcer',
    targetHeight: 1.9,
  },
  medusa_drone: {
    filename: 'medusa_drone.glb',
    path: '/assets/enemies/medusa_drone.glb',
    refTag: 'ref-31',
    role: 'drone',
    targetHeight: 1.2,
  },
  porcelain_android: {
    filename: 'porcelain_android.glb',
    path: '/assets/enemies/porcelain_android.glb',
    refTag: 'ref-20',
    role: 'standin',
    targetHeight: 1.75,
  },
  shadow_double_walker: {
    filename: 'shadow_double_walker.glb',
    path: '/assets/enemies/shadow_double_walker.glb',
    refTag: 'ref-25',
    role: 'runner',
    targetHeight: 1.8,
  },
  tesla_zealot: {
    filename: 'tesla_zealot.glb',
    path: '/assets/enemies/tesla_zealot.glb',
    refTag: 'ref-05',
    role: 'heretic',
    targetHeight: 1.85,
  },
  uv_gallery_performer: {
    filename: 'uv_gallery_performer.glb',
    path: '/assets/enemies/uv_gallery_performer.glb',
    refTag: 'ref-17',
    role: 'standin',
    targetHeight: 1.8,
  },
  winged_eye_swarm: {
    filename: 'winged_eye_swarm.glb',
    path: '/assets/enemies/winged_eye_swarm.glb',
    refTag: 'ref-35',
    role: 'drone',
    targetHeight: 0.9,
  },
  wire_scribble_phantom: {
    filename: 'wire_scribble_phantom.glb',
    path: '/assets/enemies/wire_scribble_phantom.glb',
    refTag: 'ref-28',
    role: 'runner',
    targetHeight: 1.7,
  },
};

/**
 * Pure biome-matched selector mapping a region's tileset and enemy kind to an optimal enemy GLB path.
 */
export function enemyGlbFor(tileset: TilesetId, kind: EnemyKind): string {
  // Drones always map to drone-class models or biome drones
  if (kind === 'drone') {
    switch (tileset) {
      case 'subdeck_media':
      case 'sodium_lightbox':
        return ENEMY_ARCHETYPE_GLBS.medusa_drone?.path ?? '/assets/enemies/medusa_drone.glb';
      case 'ferrofluid_forge':
      case 'amber_dew':
        return ENEMY_ARCHETYPE_GLBS.chrome_mylar_tripod?.path ?? '/assets/enemies/chrome_mylar_tripod.glb';
      case 'triptych_monolith':
      case 'wet_room_finale':
        return ENEMY_ARCHETYPE_GLBS.winged_eye_swarm?.path ?? '/assets/enemies/winged_eye_swarm.glb';
      default:
        return ENEMY_ARCHETYPE_GLBS.medusa_drone?.path ?? '/assets/enemies/medusa_drone.glb';
    }
  }

  // Runners / fast units
  if (kind === 'runner') {
    switch (tileset) {
      case 'white_void':
      case 'frost_monolith':
        return ENEMY_ARCHETYPE_GLBS.chitin_visor_stalker?.path ?? '/assets/enemies/chitin_visor_stalker.glb';
      case 'astrolabe_abyss':
      case 'cyanotype_vault':
        return ENEMY_ARCHETYPE_GLBS.shadow_double_walker?.path ?? '/assets/enemies/shadow_double_walker.glb';
      case 'schematic_vellum':
      case 'hub_bleach':
        return (
          ENEMY_ARCHETYPE_GLBS.wire_scribble_phantom?.path ?? '/assets/enemies/wire_scribble_phantom.glb'
        );
      default:
        return ENEMY_ARCHETYPE_GLBS.chitin_visor_stalker?.path ?? '/assets/enemies/chitin_visor_stalker.glb';
    }
  }

  // Enforcers / heavy units
  if (kind === 'enforcer') {
    switch (tileset) {
      case 'ferrofluid_forge':
      case 'hub_foundry':
        return ENEMY_ARCHETYPE_GLBS.four_armed_enforcer?.path ?? '/assets/enemies/four_armed_enforcer.glb';
      case 'amber_dew':
      case 'sodium_lightbox':
        return ENEMY_ARCHETYPE_GLBS.bio_plated_berserker?.path ?? '/assets/enemies/bio_plated_berserker.glb';
      case 'hub_collapse':
      case 'splintered_web':
        return ENEMY_ARCHETYPE_GLBS.head_tank_trooper?.path ?? '/assets/enemies/head_tank_trooper.glb';
      default:
        return ENEMY_ARCHETYPE_GLBS.hex_dome_trooper?.path ?? '/assets/enemies/hex_dome_trooper.glb';
    }
  }

  // Heretics / zealots
  if (kind === 'heretic') {
    switch (tileset) {
      case 'corroded_noir':
      case 'projection_sanctuary':
        return ENEMY_ARCHETYPE_GLBS.tesla_zealot?.path ?? '/assets/enemies/tesla_zealot.glb';
      default:
        return ENEMY_ARCHETYPE_GLBS.cyber_skull_husk?.path ?? '/assets/enemies/cyber_skull_husk.glb';
    }
  }

  // Stand-ins & understudies mapping by tileset aesthetic
  switch (tileset) {
    case 'white_void':
    case 'hub_bleach':
      return ENEMY_ARCHETYPE_GLBS.porcelain_android?.path ?? '/assets/enemies/porcelain_android.glb';
    case 'corroded_noir':
      return ENEMY_ARCHETYPE_GLBS.crt_goggle_automaton?.path ?? '/assets/enemies/crt_goggle_automaton.glb';
    case 'bloom_gallery':
    case 'hub_gallery':
      return ENEMY_ARCHETYPE_GLBS.uv_gallery_performer?.path ?? '/assets/enemies/uv_gallery_performer.glb';
    case 'triptych_monolith':
    case 'polarized_prism':
      return (
        ENEMY_ARCHETYPE_GLBS.crimson_thread_mannequin?.path ?? '/assets/enemies/crimson_thread_mannequin.glb'
      );
    case 'synaptic_cortex':
    case 'astrolabe_abyss':
      return ENEMY_ARCHETYPE_GLBS.cortex_walker?.path ?? '/assets/enemies/cortex_walker.glb';
    default:
      return ENEMY_ARCHETYPE_GLBS.crt_goggle_automaton?.path ?? '/assets/enemies/crt_goggle_automaton.glb';
  }
}
