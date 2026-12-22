/** Applies a change of the settings everywhere at once, while the game runs. */

import { parseBindings, parsePadBindings } from '../../../engine/bindings';
import type { InputState } from '../../../engine/input';
import type { OrbitalTransitionOverlay } from '../../hud/orbitalTransitionOverlay';
import { applyReducedMotionAttr, applyUiSkin } from '../../hud/skinRegistry';
import type { Settings } from '../../hud/state';
import { storeSettings } from '../../storage';
import type { ViewContext } from '../../view/types';
import type { HudStore, LiveSettings } from '../types';

/** The text and the HUD are scaled together unless the player sets both. */
export function mergeSettings(settings: Settings, patch: Partial<Settings>): Settings {
  const next = { ...settings, ...patch };
  if ('bindings' in patch || 'keybinds' in patch) {
    next.bindings = parseBindings(patch.bindings ?? patch.keybinds);
    delete next.keybinds;
  }
  if ('padBindings' in patch) next.padBindings = parsePadBindings(patch.padBindings);
  if (patch.hudScale !== undefined && patch.textScale === undefined) next.textScale = patch.hudScale;
  else if (patch.textScale !== undefined && patch.hudScale === undefined) {
    next.hudScale = Math.max(0.85, Math.min(1.25, patch.textScale));
  }
  return next;
}

export function createSettingsIntent(deps: {
  settings: LiveSettings;
  onPaintDecay?(mode: Settings['paintDecay']): void;
  testMode: boolean;
  ctx: ViewContext;
  store: HudStore;
  // Created after the HUD, which needs this intent.
  input(): Pick<InputState, 'setBindings'>;
  overlay(): OrbitalTransitionOverlay | null;
  setVolumes(): void;
}): (patch: Partial<Settings>) => void {
  const { settings, ctx } = deps;
  return (patch) => {
    const next = mergeSettings(settings.current, patch);
    settings.current = next;
    if (patch.paintDecay !== undefined) deps.onPaintDecay?.(next.paintDecay);
    ctx.reducedMotion = next.reducedMotion;
    ctx.reduceFlashing = next.reduceFlashing;
    ctx.combatText = next.combatText;
    applyUiSkin(next.uiSkin);
    applyReducedMotionAttr(next.reducedMotion);
    if ('keybinds' in patch || 'bindings' in patch || 'padBindings' in patch)
      deps.input().setBindings(next.bindings, next.padBindings);
    deps.store.setState({ settings: next });
    const overlay = deps.overlay();
    overlay?.setEnabled(!next.reduceFlashing);
    if (next.reducedMotion) overlay?.stop();
    deps.setVolumes();
    if (!deps.testMode) void storeSettings(next);
  };
}
