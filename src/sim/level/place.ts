import type { SceneId } from '../actions';
import { hubDefForDepth } from './hubs';
import { GALLERY_ZONE_NAMES, PLACE_NAMES } from './tuning';

/**
 * Display name of the place a run is in. A hub carries the label of its sector
 * (its depth), the Stacks carry their floor, a gallery zone its own name, every
 * other scene its fixed name.
 */
export function placeName(scene: SceneId, depth: number, tilesetId?: string): string {
  if (scene === 'hub') return hubDefForDepth(depth).label;
  if (tilesetId === 'wet_room_finale') return 'SUB-LEVEL 00 // CONDENSER PLENUM';
  if (scene === 'stacks') return `${PLACE_NAMES.stacks} // FLOOR ${depth}`;
  if (scene === 'foundry' && tilesetId !== undefined && tilesetId in GALLERY_ZONE_NAMES) {
    return GALLERY_ZONE_NAMES[tilesetId as keyof typeof GALLERY_ZONE_NAMES];
  }
  return PLACE_NAMES[scene];
}
