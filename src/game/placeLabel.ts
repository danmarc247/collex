import type { SceneId } from '../sim/actions';
import { getZoneModule } from '../sim/content/registry';
import { zoneLabel } from './deployZone';

/** The name of a place on the loading screen and in the travel animation. */
export function placeLabel(sceneId: SceneId, depth: number, zoneId: string | undefined): string {
  if (sceneId === 'hub') {
    if (depth === 1) return 'OUTPOST II // SODIUM SANCTUARY';
    if (depth === 2) return 'OUTPOST III // GALLERY';
    if (depth === 3) return 'OUTPOST IV // ENGINE';
    if (depth === 4) return 'OUTPOST V // ARCHIVE';
    return 'OUTPOST-04 // HUB';
  }
  if (sceneId === 'foundry') {
    if (zoneId && getZoneModule(zoneId)) return zoneLabel(zoneId);
    return 'SECTOR II // FOUNDRY';
  }
  if (sceneId === 'stacks') return `SECTOR // STACKS F${String(Math.max(1, depth)).padStart(2, '0')}`;
  return `SECTOR // ${sceneId.toUpperCase()}`;
}
