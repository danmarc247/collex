/** The files of the walking crew. Their maps lie on one sheet, a row per person in the order of `HUB_CREW_IDS`. */
import { HUB_CREW_IDS } from '../../../../sim/npc/crewCast';
import { loadSheet } from '../people/personMaps';
import { LIBRARY_FILE } from '../skin/library';

export const CREW_MAPS_FILE = 'assets/characters/crew_maps.webp';

export const crewFile = (id: string, far: boolean): string => `${far ? 'far/' : ''}crew_${id}`;

/** What Outpost-04 downloads. Tiers without detail draw the far versions only, and those need no maps. */
export function crewFiles(detail: boolean): readonly string[] {
  const models = (far: boolean) => HUB_CREW_IDS.map((id) => `assets/characters/${crewFile(id, far)}.glb`);
  return detail ? [...models(false), ...models(true), CREW_MAPS_FILE, LIBRARY_FILE] : models(true);
}

export const loadCrewSkin = () => loadSheet(CREW_MAPS_FILE, HUB_CREW_IDS.length);
