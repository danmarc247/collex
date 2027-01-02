/** Shared panel open/close helpers for the HUD root so `index.ts` stays concise. */
import { activeTriggerEl } from './focusTargets';
import type { HudPanel } from './hudKeys';
import type { OutpostPanelKind, OverlayController } from './overlayMachine';
import type { HudState } from './state';

export function createPanelToggles(deps: {
  store: { getState(): HudState };
  overlay: OverlayController;
  mustAnswer(): boolean;
  sound(name: 'open' | 'close'): void;
  rerender(): void;
  isOutpostPanel(state: OverlayController['state']): boolean;
  setSuppressStationIntent(value: boolean): void;
}) {
  const { store, overlay, mustAnswer, sound, rerender, isOutpostPanel, setSuppressStationIntent } = deps;

  const toggleWithFocus = (
    type: 'TOGGLE_INVENTORY' | 'TOGGLE_SKILL_LOADOUT' | 'TOGGLE_SETTINGS',
    open: boolean,
  ) => {
    if (mustAnswer()) return;
    overlay.send({ type, open, returnFocusEl: open ? activeTriggerEl() : undefined });
  };

  function togglePlayPanel(kind: HudPanel, open?: boolean): void {
    if (store.getState().flow !== 'playing' || mustAnswer()) return;
    const next = open ?? !overlay.isOpen(kind);
    if (next && kind === 'skillLoadout' && (store.getState().training ?? 30) < 2) return;
    overlay.send({
      type: 'TOGGLE',
      overlay: kind,
      open: next,
      returnFocusEl: next ? activeTriggerEl() : undefined,
    });
    rerender();
  }

  function setOutpostPanel(kind: OutpostPanelKind, open?: boolean): void {
    if (mustAnswer()) return;
    const s = store.getState();
    const next = open ?? !overlay.isOpen(kind);
    if (next === overlay.isOpen(kind) || (next && s.flow !== 'playing')) return;
    sound(next ? 'open' : 'close');
    overlay.send({
      type: 'TOGGLE',
      overlay: kind,
      open: next,
      returnFocusEl: next && !isOutpostPanel(overlay.state) ? activeTriggerEl() : undefined,
    });
    rerender();
  }

  function toggleGuide(open?: boolean): void {
    if (mustAnswer()) return;
    overlay.send({
      type: 'TOGGLE_GUIDE',
      open,
      returnFocusEl: open === false ? undefined : activeTriggerEl(),
    });
    rerender();
  }

  function openAtlas(): void {
    if (mustAnswer()) return;
    overlay.send({ type: 'OPEN', overlay: 'worldMap', returnFocusEl: activeTriggerEl() });
    rerender();
  }

  function closeStation(): void {
    setSuppressStationIntent(true);
    try {
      overlay.send({ type: 'TOGGLE_STATION', open: false });
    } finally {
      setSuppressStationIntent(false);
    }
  }

  return {
    setInventory: (open: boolean) => toggleWithFocus('TOGGLE_INVENTORY', open),
    setSkillLoadout: (open: boolean) => togglePlayPanel('skillLoadout', open),
    setSettings: (open: boolean) => toggleWithFocus('TOGGLE_SETTINGS', open),
    togglePlayPanel,
    setOutpostPanel,
    toggleGuide,
    openAtlas,
    closeStation,
  };
}
