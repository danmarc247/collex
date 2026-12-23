import { AILMENT_COMBO_UNLOCK_LEVEL } from './definitions.data';

const SECTOR2_PLUS_SCENES: ReadonlySet<string> = new Set(['foundry', 'stacks']);
const SECTOR2_PLUS_TILESETS: ReadonlySet<string> = new Set([
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
  'bloom_gallery',
  'triptych_monolith',
  'polarized_prism',
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
  'wet_room_finale',
]);

/**
 * Deterministic progression gate for cross-ailment combo detonations.
 * Returns `true` when Unit Level >= 7 or when fighting in a Sector 2+ combat zone
 * (`foundry`, `stacks`, or a Sector 2+ tileset); returns `false` for Lv 1–6 in Sector 1.
 */
export function areAilmentCombosUnlocked(level: number, sceneId?: string, tilesetId?: string): boolean {
  if (Number.isFinite(level) && level >= AILMENT_COMBO_UNLOCK_LEVEL) return true;
  if (sceneId !== undefined && SECTOR2_PLUS_SCENES.has(sceneId)) return true;
  if (tilesetId !== undefined && SECTOR2_PLUS_TILESETS.has(tilesetId)) return true;
  return false;
}
