/** The prompt for the first combination. The same object until a key or the prompt itself changes. */
import { type ComboHint, readComboHint } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

export function createComboHintFeed() {
  let shown: ComboHint | null = null;
  return {
    read(sim: Sim): ComboHint | null {
      const now = readComboHint(sim);
      if (now?.poisonSlot !== shown?.poisonSlot || now?.burnSlot !== shown?.burnSlot) shown = now;
      return shown;
    },
  };
}
