/**
 * The files a place needs, from the same tables the level and figure views read. For downloads
 * ahead of time: nothing is loaded here.
 */
import { ANIMS, CHARACTERS, SURFACES } from '../../../engine/assets/manifest';
import type { TierName } from '../../../engine/quality';
import { bossSpecForTileset } from '../actors/bossModels';
import { kitsOfZone } from '../actors/kits/table';
import { neededSets } from './index';
import { TILESET_LANDMARKS } from './murals';
import { propSpecsFor } from './props/tilesetProps';
import { SECONDARY_LANDMARKS } from './stations/landmarkAnchor';
import { HUB_I_STATION_ASSETS } from './stations/stationBuilders';
import { SECTORS, TILESETS, type TilesetId } from './tilesets';
import { TIER } from './tuning';

const HUBS: ReadonlySet<TilesetId> = new Set(SECTORS.map((s) => s.hub));

const sitePath = (path: string): string => path.replace(/^\/?(public\/)?/, '');

export function placeFiles(id: TilesetId, tier: TierName): string[] {
  const tileset = TILESETS[id];
  const files: string[] = [];
  for (const c of Object.values(CHARACTERS)) files.push(c.file);
  for (const a of Object.values(ANIMS)) files.push(a.file);
  for (const surface of neededSets(tileset)) {
    const { color, normal, orm } = SURFACES[surface];
    files.push(color, normal, orm);
  }
  if (TIER[tier].detail) {
    for (const [, name] of propSpecsFor(tileset)) files.push(`assets/props/${name}.glb`);
    // Which of the two landmarks stands there depends on the seed of the floor.
    for (const glb of [TILESET_LANDMARKS[id].landmarkGlb, SECONDARY_LANDMARKS[id]]) if (glb) files.push(glb);
  }
  const kits = new Set(Object.values(kitsOfZone(id) ?? {}));
  for (const kit of kits) files.push(`assets/enemies/parts/${kit}.glb`);
  if (kits.has('ferrofluid_hound') || kits.has('void_fracture_hound')) {
    files.push('assets/characters/anim_hound.glb');
  }
  if (!HUBS.has(id)) files.push(bossSpecForTileset(id).glbPath);
  if (id === 'projection_sanctuary') {
    for (const spec of Object.values(HUB_I_STATION_ASSETS)) {
      files.push(`assets/props/${spec.stationGlb}.glb`);
      if (spec.operatorGlb) files.push(`assets/characters/${spec.operatorGlb}.glb`);
    }
  }
  return [...new Set(files.map(sitePath))];
}
