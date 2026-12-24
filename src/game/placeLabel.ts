import type { SceneId } from '../sim/actions';
import { getZoneModule } from '../sim/content/registry';
import { zoneLabel } from './deployZone';
import { outpostAt } from './outpostNames';

/** The name of a place on the loading screen and in the travel animation. */
export function placeLabel(sceneId: SceneId, depth: number, zoneId: string | undefined): string {
  if (sceneId === 'hub') return outpostAt(depth).title;
  if (sceneId === 'foundry') {
    if (zoneId && getZoneModule(zoneId)) return zoneLabel(zoneId);
    return 'SECTOR II // FOUNDRY';
  }
  return `SECTOR // ${sceneId.toUpperCase()}`;
}
