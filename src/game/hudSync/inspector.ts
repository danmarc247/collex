/** The rogue inspector for the HUD: warning, challenge and last word. Nothing before the warning. */
import { readInspector } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { InspectorHudState } from '../contracts/inspectorHud';
import { inspectorText } from '../contracts/strings/rogueInspectors';

export const INSPECTOR_CARD = {
  /** Steps the warning and the last word stay. */
  warning: 8 * 60,
  lastWord: 6 * 60,
  /** In a fight the card shows up to this distance (m). */
  range: 26,
} as const;

export function createInspectorFeed() {
  let shown: InspectorHudState | null = null;
  let side = '';

  /** Keeps the object while nothing changed, so the HUD does no work. */
  function publish(next: InspectorHudState): InspectorHudState {
    const keys = Object.keys(next) as (keyof InspectorHudState)[];
    if (!shown || keys.some((key) => shown?.[key] !== next[key])) shown = Object.freeze(next);
    return shown;
  }

  return {
    reset(): void {
      shown = null;
    },
    read(sim: Sim, player: { readonly x: number; readonly z: number }): InspectorHudState | null {
      const rival = readInspector(sim);
      if (!rival || rival.phase === 'ahead') {
        shown = null;
        return null;
      }
      const { phase, since, name, technique, challenge, missed, tally, x, z } = rival;
      if (!shown) side = inspectorText.side(x - player.x, z - player.z);
      const card =
        phase === 'near'
          ? since < INSPECTOR_CARD.warning
          : phase === 'beaten'
            ? since < INSPECTOR_CARD.lastWord
            : Math.hypot(x - player.x, z - player.z) < INSPECTOR_CARD.range;
      return publish({
        name,
        technique,
        challenge,
        phase,
        card,
        side,
        missed,
        seconds: challenge === 'quick' && phase === 'fight' ? Math.ceil(rival.quickLeft / 60) : null,
        beaten: tally.beaten,
        challenges: tally.challenges,
        // Tenths of a metre: finer steps would redraw the map for nothing.
        x: Math.round(x * 10) / 10,
        z: Math.round(z * 10) / 10,
      });
    },
  };
}
