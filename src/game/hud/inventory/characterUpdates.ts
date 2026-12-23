/** Keep D3 redraws independent of bag contents, currency, vitals and XP progress. */
import type { Item } from '../../../sim/items';
import { DEFAULT_CHARACTER } from '../character/characterMath';
import { type CharacterModel, deriveModel } from '../character/model';
import { itemSig } from '../itemview';
import type { HudState } from '../state';

type SheetState = Pick<
  HudState,
  'equipped' | 'character' | 'hp' | 'hpMax' | 'energyMax' | 'friction' | 'ailments'
>;

export function createCharacterUpdates<S extends SheetState>(
  drawCharts: (model: CharacterModel) => void,
  drawColumn: (state: S, model: CharacterModel) => void,
) {
  let model: CharacterModel | undefined;
  let chartKey = '';
  let columnKey = '';
  return {
    reset() {
      model = undefined;
    },
    update(state: S, preview: Item | null, equipmentKey: string) {
      const c = state.character ?? DEFAULT_CHARACTER;
      const nextChart = `${equipmentKey}|${c.level}|${c.weaponClass}|${c.chassisProfileId ?? ''}|${c.sovereignCatalysts ?? ''}|${preview ? itemSig(preview) : '-'}`;
      const changed = !model || chartKey !== nextChart;
      if (!model || changed) {
        model = deriveModel(state, preview);
        chartKey = nextChart;
        drawCharts(model);
      }
      const a = state.ailments;
      const nextColumn = `${c.xp}|${c.xpNext}|${Math.round(state.hp)}|${Math.round(state.hpMax)}|${Math.round(state.energyMax)}|${Math.round(state.friction)}|${a?.burn?.stacks ?? 0}|${a?.poison?.stacks ?? 0}|${a?.shock?.stacks ?? 0}`;
      if (!changed && nextColumn === columnKey) return;
      columnKey = nextColumn;
      drawColumn(state, model.info === c ? model : { ...model, info: c });
    },
  };
}
