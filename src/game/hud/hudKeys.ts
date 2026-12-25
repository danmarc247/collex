/** Which panel a key opens during play. The player's bindings decide. */

import { type ActionName, actionOfKey, type Bindings, DEFAULT_BINDINGS } from '../../engine/input';

export type HudPanel = 'inventory' | 'skillLoadout' | 'localMap' | 'worldMap' | 'guide';

export const PANEL_ACTIONS: Readonly<Record<HudPanel, ActionName>> = {
  inventory: 'inventory',
  skillLoadout: 'skills',
  localMap: 'map',
  worldMap: 'atlas',
  guide: 'guide',
};
const PANELS = Object.keys(PANEL_ACTIONS) as HudPanel[];

export function hudPanelOfCode(code: string, bindings: Bindings): HudPanel | null {
  const action = actionOfKey(bindings, code);
  return PANELS.find((panel) => PANEL_ACTIONS[panel] === action) ?? null;
}

/** By the printed letter too, for layouts where a default key sits on another place. */
export function hudPanelOfKey(
  e: { readonly code: string; readonly key: string },
  bindings: Bindings,
): HudPanel | null {
  if (actionOfKey(bindings, e.code)) return hudPanelOfCode(e.code, bindings);
  const letter = `Key${e.key?.toUpperCase()}`;
  return (
    PANELS.find((panel) => {
      const action = PANEL_ACTIONS[panel];
      return DEFAULT_BINDINGS[action].includes(letter) && bindings[action].includes(letter);
    }) ?? null
  );
}
