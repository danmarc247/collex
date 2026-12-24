/** The keys that open a panel during play, unless the player has bound them to an action. */

import { actionOfKey, type Bindings } from '../../engine/input';

export type HudPanel = 'inventory' | 'skillLoadout' | 'localMap' | 'worldMap';

const HUD_PANEL_KEYS: Readonly<Record<string, HudPanel>> = {
  KeyI: 'inventory',
  KeyC: 'inventory',
  KeyK: 'skillLoadout',
  KeyM: 'localMap',
  KeyN: 'worldMap',
};

export const HUD_KEYS: readonly string[] = Object.keys(HUD_PANEL_KEYS);

/** The panel of a HUD key. An action bound to the same key wins; for the inventory both mean the same. */
export function hudPanelOfCode(code: string, bindings: Bindings): HudPanel | null {
  const panel = HUD_PANEL_KEYS[code] ?? null;
  const action = actionOfKey(bindings, code);
  return action === undefined || action === panel ? panel : null;
}

/** By the printed letter too, for layouts where it sits on another key. */
export function hudPanelOfKey(
  e: { readonly code: string; readonly key: string },
  bindings: Bindings,
): HudPanel | null {
  const byPlace = hudPanelOfCode(e.code, bindings);
  if (byPlace || actionOfKey(bindings, e.code)) return byPlace;
  return HUD_PANEL_KEYS[`Key${e.key?.toUpperCase()}`] ?? null;
}
