import type { SceneId } from '../actions';
import { hubDefForDepth } from './hubs';
import { EARLY_ZONE_NAMES, GALLERY_ZONE_NAMES, LATE_ZONE_NAMES, PLACE_NAMES } from './tuning';

const ZONE_NAMES: Readonly<Record<string, string>> = {
  ...EARLY_ZONE_NAMES,
  ...GALLERY_ZONE_NAMES,
  ...LATE_ZONE_NAMES,
};

/** Name of the last arena; the interface changes there. */
export const FINALE_PLACE = 'SUB-LEVEL 00 // CONDENSER PLENUM';

/**
 * Display name of the place a run is in. A hub carries the label of its sector
 * (its depth), the Stacks carry their floor, a campaign Zone its own name, every
 * other scene its fixed name.
 */
export function placeName(scene: SceneId, depth: number, tilesetId?: string): string {
  if (scene === 'hub') return hubDefForDepth(depth).label;
  if (tilesetId === 'wet_room_finale') return FINALE_PLACE;
  if (scene === 'stacks') return `${PLACE_NAMES.stacks} // FLOOR ${depth}`;
  const zoneName = scene === 'tenement' || scene === 'foundry' ? ZONE_NAMES[tilesetId ?? ''] : undefined;
  if (zoneName) return zoneName;
  return PLACE_NAMES[scene];
}
