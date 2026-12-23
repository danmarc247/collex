/** Keep D3 redraws independent of bag contents, currency, vitals and XP progress. */
import type { Item } from '../../../sim/items';
import { DEFAULT_CHARACTER } from '../character/characterMath';
import { type CharacterModel, deriveModel, withPreview } from '../character/model';
import { itemSig } from '../itemview';
import type { HudState } from '../state';
import { compareItem } from './comparison';

type SheetState = Pick<
  HudState,
  'equipped' | 'character' | 'hp' | 'hpMax' | 'energyMax' | 'friction' | 'ailments'
>;

export function createCharacterUpdates<S extends SheetState>(
  drawCharts: (model: CharacterModel) => void,
  drawColumn: (state: S, model: CharacterModel) => void,
) {
  let model: CharacterModel | undefined;
  let base: CharacterModel | undefined;
  let baseKey = '';
  let previewKey = '';
  let columnKey = '';
  return {
    reset() {
      model = undefined;
      base = undefined;
    },
    compare(state: S, item: Item) {
      // A pinned inspector can remain visible after the radar preview clears.
      return compareItem(state, item, model?.preview?.item === item ? model : undefined);
    },
    update(state: S, preview: Item | null, equipmentKey: string) {
      const c = state.character ?? DEFAULT_CHARACTER;
      const nextBase = `${equipmentKey}|${c.level}|${c.weaponClass}|${c.chassisProfileId ?? ''}|${c.sovereignCatalysts ?? ''}`;
      const changed = !base || baseKey !== nextBase;
      if (!base || changed) {
        base = deriveModel(state, null);
        baseKey = nextBase;
      }
      const nextPreview = preview ? itemSig(preview) : '';
      if (changed || previewKey !== nextPreview) {
        model = preview ? withPreview(base, preview) : base;
        previewKey = nextPreview;
        drawCharts(model);
      }
      const a = state.ailments;
      const nextColumn = `${c.xp}|${c.xpNext}|${Math.round(state.hp)}|${Math.round(state.hpMax)}|${Math.round(state.energyMax)}|${Math.round(state.friction)}|${a?.burn?.stacks ?? 0}|${a?.poison?.stacks ?? 0}|${a?.shock?.stacks ?? 0}`;
      if (!changed && nextColumn === columnKey) return;
      columnKey = nextColumn;
      drawColumn(state, base.info === c ? base : { ...base, info: c });
    },
  };
}
