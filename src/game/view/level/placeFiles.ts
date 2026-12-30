/**
 * The files a place needs, from the same tables the level and figure views read. For downloads
 * ahead of time, import only the matching table. Model and image fetches run in the prefetcher.
 */

import { KIT_DETAILS, shouldUseKtx2Textures, toKtx2Path } from '../../../engine/assets';
import { ANIMS, CHARACTERS, SURFACES } from '../../../engine/assets/manifest';
import { sampleFiles } from '../../../engine/audio/samples/manifest';
import type { TierName } from '../../../engine/quality';
import { findSectorForTileset, importSectorChunk } from '../../sectors/registry';
import { arsenalFiles } from '../actors/arsenal/maps';
import { bossMapFiles } from '../actors/bossMaps';
import { bossSpecForTileset } from '../actors/bossModels';
import { crewFiles } from '../actors/hubNpcView/crewMaps';
import { kitsOfZone, TEXTURED_KITS } from '../actors/kits/table';
import { LIBRARY_FILE } from '../actors/skin/library';
import { bossSkinFiles, skinFiles } from '../actors/skin/maps';
import { deviceFile } from './devices/deviceModels';
import { exhibitFile } from './exhibitFiles';
import { GRAIN_FILE } from './harmony/objectGrain';
import { WEAR_FILE } from './harmony/objectWear';
import { patternFileForZone } from './harmony/patternDetail';
import { TILESET_LANDMARKS } from './murals';
import { neededSets } from './neededSets';
import { fieldFurniture } from './props/fieldFurniture';
import { withVariety } from './props/propVariety';
import { SECONDARY_LANDMARKS } from './stations/landmarkAnchor';
import { LIGHT_WALLS } from './stations/lightWallTuning';
import { operatorFiles } from './stations/operatorModel';
import { HUB_STATION_ASSETS, operatorAt } from './stations/stationModels';
import { SECTORS, TILESETS, type TilesetId } from './tilesets';
import { towerFiles } from './towers/towerTable';
import { TIER } from './tuning';

const HUBS: ReadonlySet<TilesetId> = new Set(SECTORS.map((s) => s.hub));

const sitePath = (path: string): string => path.replace(/^\/?(public\/)?/, '');

export async function placeFiles(
  id: TilesetId,
  tier: TierName,
  phase: 'title' | 'level' = 'level',
): Promise<string[]> {
  // Before character selection either the tutorial or a saved outpost can win.
  // Warm the player, common skeleton and stand-in first. Never fetch both sets of scenery.
  if (phase === 'title') {
    const { auditor, standin } = CHARACTERS;
    const animation = ANIMS[auditor.anim];
    return [auditor.file, ...(animation ? [animation.file] : []), standin.file].map(sitePath);
  }
  const tileset = TILESETS[id];
  const files: string[] = ['assets/field/press.webp', 'assets/field/alloy.webp', ...arsenalFiles(tier)];
  const patternFile = patternFileForZone(id);
  if (patternFile) files.push(patternFile);
  const sectorIndex = SECTORS.findIndex(
    (s) => s.hub === id || s.zones.some((zone) => zone === id) || s.finale === id,
  );
  if (sectorIndex >= 0) files.push(...sampleFiles(`sector-${(sectorIndex + 1) as 1 | 2 | 3 | 4 | 5}`));
  for (const c of Object.values(CHARACTERS)) files.push(c.file);
  for (const a of Object.values(ANIMS)) files.push(a.file);
  const useKtx2 = shouldUseKtx2Textures();
  const surfacePath = (p: string): string => (useKtx2 ? (toKtx2Path(p) ?? p) : p);
  for (const id of Object.values(KIT_DETAILS)) files.push(surfacePath(SURFACES[id].color));
  for (const surface of neededSets(tileset)) {
    const { color, normal, orm, emissive } = SURFACES[surface];
    files.push(surfacePath(color), surfacePath(normal), surfacePath(orm));
    if (emissive) files.push(surfacePath(emissive));
  }
  const devices = deviceFile(id);
  if (devices) files.push(devices);
  const { mural, plate } = LIGHT_WALLS[id];
  if (mural) files.push(mural);
  if (plate) files.push(plate);
  if (TIER[tier].detail) {
    files.push(GRAIN_FILE, WEAR_FILE, ...towerFiles(id));
    const portrait = exhibitFile(id, tier === 'mid');
    if (portrait) files.push(portrait);
    const sector = findSectorForTileset(id);
    if (!sector) throw new Error(`No sector for ${id}`);
    const { props } = await importSectorChunk(sector.id);
    const specs = props[id];
    if (!specs) throw new Error(`No prop mapping for ${id}`);
    for (const [kind, name] of withVariety(id, specs))
      if (!fieldFurniture.has(kind)) files.push(`assets/props/${name}.glb`);
    // Which of the two landmarks stands there depends on the seed of the floor.
    for (const glb of [TILESET_LANDMARKS[id].landmarkGlb, SECONDARY_LANDMARKS[id]]) if (glb) files.push(glb);
  }
  const kits = new Set(Object.values(kitsOfZone(id) ?? {}));
  for (const kit of kits) files.push(`assets/enemies/${TIER[tier].detail ? 'parts' : 'crowd'}/${kit}.glb`);
  const textured = TIER[tier].detail ? [...kits].filter((kit) => TEXTURED_KITS.has(kit)) : [];
  if (textured.length) files.push(LIBRARY_FILE, ...textured.flatMap(skinFiles));
  if (kits.has('ferrofluid_hound') || kits.has('void_fracture_hound')) {
    files.push('assets/characters/anim_hound.glb');
  }
  if (HUBS.has(id)) {
    for (const spec of Object.values(HUB_STATION_ASSETS)) {
      files.push(`assets/props/${spec.stationGlb}.glb`);
      const operator = operatorAt(spec, id);
      if (operator) files.push(...operatorFiles(operator, TIER[tier].detail));
    }
    // Only Outpost-04 has people who walk about.
    if (id === 'projection_sanctuary') files.push(...crewFiles(TIER[tier].detail));
  } else {
    const boss = bossSpecForTileset(id);
    files.push(boss.glbPath);
    if (boss.textured && TIER[tier].detail) files.push(LIBRARY_FILE, ...bossSkinFiles(boss.id));
    if (boss.painted) files.push(...bossMapFiles(boss.id));
  }
  return [...new Set(files.map(sitePath))];
}
