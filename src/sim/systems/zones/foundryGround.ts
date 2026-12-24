import type { Sector2ZoneIdContract } from '../../content/contracts';
import type { SceneId } from '../../world/actions';
import { lateZone } from '../lateSectorProgress';
import { isGalleryZoneId } from './galleryArena';

/**
 * True on the ground of Sector II, with its heat, surges and vents. The Zones of Sectors III to V are built
 * on the same layout and run in the same scene, but bring their own hazards.
 */
export function isFoundryGround(scene: SceneId, tilesetId: string | null | undefined): boolean {
  return scene === 'foundry' && !isGalleryZoneId(tilesetId) && !lateZone(tilesetId ?? '');
}

const FOUNDRY_ZONES: readonly Sector2ZoneIdContract[] = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'];

/** The Zone of Sector II with this id; for a floor without one, a Zone picked by its seed. */
export function foundryZoneFor(id: string | null | undefined, seed: number): Sector2ZoneIdContract {
  return (
    FOUNDRY_ZONES.find((zone) => zone === id) ??
    FOUNDRY_ZONES[Math.abs(seed) % FOUNDRY_ZONES.length] ??
    'sodium_lightbox'
  );
}
