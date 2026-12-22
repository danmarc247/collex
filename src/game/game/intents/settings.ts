/** Applies a change of the settings everywhere at once, while the game runs. */
import type { StoreApi } from 'zustand/vanilla';
import { type InputState, mergeBindings } from '../../../engine/input';
import type { OrbitalTransitionOverlay } from '../../hud/orbitalTransitionOverlay';
import { applyReducedMotionAttr, applyUiSkin } from '../../hud/skinRegistry';
import type { HudState, Settings } from '../../hud/state';
import { storeSettings } from '../../storage';
import type { ViewContext } from '../../view/types';
import type { LiveSettings } from '../types';

/** The text and the HUD are scaled together unless the player sets both. */
export function mergeSettings(settings: Settings, patch: Partial<Settings>): Settings {
  const next = { ...settings, ...patch };
  if (patch.hudScale !== undefined && patch.textScale === undefined) next.textScale = patch.hudScale;
  else if (patch.textScale !== undefined && patch.hudScale === undefined) {
    next.hudScale = Math.max(0.85, Math.min(1.25, patch.textScale));
  }
  return next;
}

export function createSettingsIntent(deps: {
  settings: LiveSettings;
  testMode: boolean;
  ctx: ViewContext;
  store: StoreApi<HudState>;
  // Created after the HUD, which needs this intent.
  input(): Pick<InputState, 'setBindings'>;
  overlay(): OrbitalTransitionOverlay | null;
  setVolumes(): void;
}): (patch: Partial<Settings>) => void {
  const { settings, ctx } = deps;
  return (patch) => {
    const next = mergeSettings(settings.current, patch);
    settings.current = next;
    ctx.reducedMotion = next.reducedMotion;
    ctx.reduceFlashing = next.reduceFlashing;
    ctx.combatText = next.combatText;
    applyUiSkin(next.uiSkin);
    applyReducedMotionAttr(next.reducedMotion);
    if ('keybinds' in patch) deps.input().setBindings(mergeBindings(next.keybinds));
    deps.store.setState({ settings: next });
    const overlay = deps.overlay();
    overlay?.setEnabled(!next.reduceFlashing);
    if (next.reducedMotion) overlay?.stop();
    deps.setVolumes();
    if (!deps.testMode) void storeSettings(next);
  };
}
