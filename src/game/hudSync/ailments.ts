/** The player's ailments: a summary that is replaced only when something it shows has changed. */
import {
  AILMENT_IDS,
  type AilmentState,
  type AilmentsSnapshot,
  summarizeAilments,
} from '../../sim/systems/ailments';

function changed(shown: AilmentsSnapshot, state: AilmentState): boolean {
  for (let i = 0; i < AILMENT_IDS.length; i++) {
    const id = AILMENT_IDS[i];
    if (!id) continue;
    const a = shown[id];
    const b = state[id];
    if (
      a.active !== b.active ||
      a.stacks !== b.stacks ||
      a.remainingSteps !== b.remainingSteps ||
      a.immunitySteps !== b.immunitySteps ||
      a.buildup !== Math.round(b.buildup * 1e4) / 1e4
    ) {
      return true;
    }
  }
  return false;
}

export function createAilmentsFeed() {
  let shown: AilmentsSnapshot | null = null;
  return {
    read(state: AilmentState): AilmentsSnapshot {
      if (!shown || changed(shown, state)) shown = summarizeAilments(state);
      return shown;
    },
    reset(): void {
      shown = null;
    },
  };
}
