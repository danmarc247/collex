/** The pieces of every breakable kind, cut from each model a Zone uses for it. */
import type * as THREE from 'three/webgpu';
import type { PropTemplate } from '../../../src/engine/assets/loader';
import { recolour } from '../../../src/game/view/level/harmony/finishes';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { type Piece, piecesOf } from '../../../src/game/view/level/props/breakup/piece';
import { buildPropGeometry } from '../../../src/game/view/level/props/propBuilders';
import { dressProp, prepareSubpixel } from '../../../src/game/view/level/props/propSurface';
import { roleOf } from '../../../src/game/view/level/props/propsView';
import { TILESET_IDS, type TilesetId } from '../../../src/game/view/level/tilesets';
import type { PropKind } from '../../../src/sim/level';
import { PROP_RULES } from '../../../src/sim/level/tuning';
import { objectUses } from './objectColours';
import { readFinishes } from './propFiles';

export const BREAKABLE = (Object.keys(PROP_RULES) as PropKind[]).filter((k) => PROP_RULES[k].breakable);

export interface Cut {
  readonly name: string;
  readonly kind: PropKind;
  readonly zone: TilesetId;
  readonly model: THREE.BufferGeometry;
  readonly pieces: Piece[];
  readonly few: Piece[];
}

const both = (name: string, kind: PropKind, zone: TilesetId, model: THREE.BufferGeometry): Cut => ({
  name: `${name} in ${zone}`,
  kind,
  zone,
  model,
  pieces: piecesOf(model, kind, ZONE_PALETTES[zone], false, 7),
  few: piecesOf(model, kind, ZONE_PALETTES[zone], true, 7),
});

/** Kit bodies in two Zones, one dark and one white. */
export function kitCuts(kinds: readonly PropKind[] = BREAKABLE): Cut[] {
  return kinds.flatMap((kind) =>
    (['corroded_noir', TILESET_IDS.find((z) => ZONE_PALETTES[z].pale) ?? 'corroded_noir'] as const).flatMap(
      (zone) =>
        [0, 1].flatMap((variant) =>
          [false, true].map((plain) => {
            const model = buildPropGeometry(kind, variant, plain);
            recolour(model, ZONE_PALETTES[zone], roleOf(kind));
            return both(`${plain ? 'plain ' : ''}${kind}${variant}`, kind, zone, model);
          }),
        ),
    ),
  );
}

/** Model files, dressed for each Zone that draws them as a breakable kind. */
export async function fileCuts(): Promise<Cut[]> {
  // The game thins the files while a Zone loads.
  await prepareSubpixel();
  const out: Cut[] = [];
  for (const [file, uses] of objectUses())
    for (const { kind, zone } of uses) {
      const own = BREAKABLE.find((k) => k === kind);
      const palette = ZONE_PALETTES[zone];
      if (!own) continue;
      const template = { geometry: await readFinishes(file) } as PropTemplate;
      const { geometry, material } = dressProp(own, template, palette, zone);
      material.dispose();
      out.push(both(file, own, zone, geometry));
    }
  return out;
}
