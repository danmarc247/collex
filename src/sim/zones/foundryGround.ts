import type { SceneId } from '../actions';
import { lateZone } from '../systems/lateSectorProgress';
import { isGalleryZoneId } from './galleryArena';

/**
 * True on the ground of Sector II, with its heat, surges and vents. The Zones of Sectors III to V are built
 * on the same layout and run in the same scene, but bring their own hazards.
 */
export function isFoundryGround(scene: SceneId, tilesetId: string | null | undefined): boolean {
  return scene === 'foundry' && !isGalleryZoneId(tilesetId) && !lateZone(tilesetId ?? '');
}
