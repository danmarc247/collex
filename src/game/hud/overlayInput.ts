import type { Hud } from './contracts';
import { debugViewAvailable } from './debugAccess';
import type { createDebugAtlas } from './debugAtlas';
import { activeTriggerEl, isFormFieldTarget, isInsideNode } from './focusTargets';
import { menuInput } from './menu/menuInput';
import type { createStackView } from './menu/stackView';
import type { OverlayController, OverlayState } from './overlayMachine';
import type { createPlayLayer } from './playLayer';
import type { OptionsDialogController } from './settings';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';
import type { createWorldMap } from './worldMap';

interface InputTargets {
  store: { getState(): HudState };
  overlay: OverlayController;
  menus: ReturnType<typeof createStackView>;
  settings: Pick<OptionsDialogController, 'isCapturingKeybind'>;
  playLayer: Pick<ReturnType<typeof createPlayLayer>, 'minimap' | 'conversation' | 'actionDock'>;
  debugAtlas: ReturnType<typeof createDebugAtlas>;
  worldMap: ReturnType<typeof createWorldMap>;
  stationDialog: HTMLElement;
  ui: Pick<Ui, 'sound'>;
  intents: Pick<HudIntents, 'flow'>;
  activeOverlayElement(state: OverlayState): HTMLElement | null;
  dismissActiveOverlay(reason: 'escape' | 'backdrop'): void;
  setInventory(open: boolean): void;
  setSkillLoadout(open: boolean): void;
  closeStation(): void;
  rerender(): void;
}

/** Install capture before widgets mount. Connect their handlers once all targets exist. */
export function captureOverlayInput(signal: AbortSignal) {
  let handleKeyDown: ((e: KeyboardEvent) => void) | null = null;
  let handleDocClick: ((e: Event) => void) | null = null;
  const onWindowKeyDown = (e: KeyboardEvent) => handleKeyDown?.(e);
  const onDocumentClick = (e: Event) => handleDocClick?.(e);

  // Register HUD capture listeners before sub-widgets so unified Escape / backdrop routing runs first.
  window.addEventListener('keydown', onWindowKeyDown, { capture: true, signal });
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', onDocumentClick, { capture: true, signal });
  }

  function connect({
    store,
    overlay,
    menus,
    settings,
    playLayer,
    debugAtlas,
    worldMap,
    stationDialog,
    ui,
    intents,
    activeOverlayElement,
    dismissActiveOverlay,
    setInventory,
    setSkillLoadout,
    closeStation,
    rerender,
  }: InputTargets): Pick<Hud, 'menuAction' | 'capturesInput'> {
    const { minimap, conversation, actionDock } = playLayer;
    const minimapRadarCanvas =
      typeof minimap.el.querySelector === 'function'
        ? minimap.el.querySelector<HTMLElement>('[data-testid="hud-minimap"]')
        : null;
    const hotbarGearBtn = actionDock.gearBtn;
    const hotbarSkillsBtn = actionDock.skillsBtn;
    const debugKeysOn = debugViewAvailable();
    // Sync overlayMachine when sub-widgets close/toggle via their own internal buttons.
    minimap.el.addEventListener(
      'click',
      () => {
        if (minimap.isExpanded()) {
          if (store.getState().flow !== 'playing') {
            minimap.setExpanded(false);
            return;
          }
          if (!overlay.isOpen('localMap')) {
            overlay.send({ type: 'TOGGLE_LOCAL_MAP', open: true, returnFocusEl: activeTriggerEl() });
            rerender();
          }
        } else if (overlay.isOpen('localMap')) {
          ui.sound('close');
          overlay.send({ type: 'TOGGLE_LOCAL_MAP', open: false });
          rerender();
        }
      },
      { signal },
    );

    worldMap.dialog.el.addEventListener(
      'click',
      () => {
        if (!worldMap.isOpen() && overlay.isOpen('worldMap')) {
          ui.sound('close');
          overlay.send({ type: 'TOGGLE_WORLD_MAP', open: false });
          rerender();
        }
      },
      { signal },
    );

    debugAtlas.triggerBtn.addEventListener(
      'click',
      () => {
        if (debugAtlas.isOpen()) {
          if (!overlay.isOpen('debug')) {
            overlay.send({ type: 'TOGGLE_DEBUG', open: true, returnFocusEl: activeTriggerEl() });
            rerender();
          }
        } else if (overlay.isOpen('debug')) {
          ui.sound('close');
          overlay.send({ type: 'TOGGLE_DEBUG', open: false });
          rerender();
        }
      },
      { signal },
    );

    debugAtlas.dialog.el.addEventListener(
      'click',
      () => {
        if (!debugAtlas.isOpen() && overlay.isOpen('debug')) {
          ui.sound('close');
          overlay.send({ type: 'TOGGLE_DEBUG', open: false });
          rerender();
        }
      },
      { signal },
    );

    conversation.el.addEventListener(
      'click',
      () => {
        if (overlay.isOpen('conversation') && !conversation.isOpen()) {
          overlay.send({ type: 'TOGGLE_CONVERSATION', open: false });
          rerender();
        }
      },
      { signal },
    );

    stationDialog.addEventListener(
      'click',
      (e) => {
        const target = e.target as { closest?: (sel: string) => Element | null } | null;
        if (target?.closest?.('[data-key="st:close"]') && overlay.isOpen('station')) {
          closeStation();
          rerender();
        }
      },
      { signal },
    );
    handleDocClick = (e: Event) => {
      if (e.defaultPrevented || !overlay.isOpen()) return;
      const activeEl = activeOverlayElement(overlay.state);
      if (activeEl && isInsideNode(activeEl, e.target)) return;
      if (
        isInsideNode(debugAtlas.triggerBtn, e.target) ||
        isInsideNode(minimapRadarCanvas, e.target) ||
        isInsideNode(hotbarGearBtn, e.target) ||
        isInsideNode(hotbarSkillsBtn, e.target)
      ) {
        return;
      }
      dismissActiveOverlay('backdrop');
    };

    handleKeyDown = (e: KeyboardEvent) => {
      if ((store.getState().collapsePhase ?? 'idle') !== 'idle') return;
      if (settings.isCapturingKeybind()) return;
      // Keep Tab inside menus. F9 remains available for debug.
      const tabInMenu =
        e.key === 'Tab' && !menus.empty && (!overlay.isOpen('debug') || isFormFieldTarget(e.target));
      if (debugKeysOn && !tabInMenu && (e.key === 'Tab' || e.key === 'F9')) {
        overlay.send({ type: 'TOGGLE_DEBUG', returnFocusEl: activeTriggerEl() });
        rerender();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const inField = isFormFieldTarget(e.target);
      if (
        (e.code === 'KeyI' ||
          e.key === 'i' ||
          e.key === 'I' ||
          e.code === 'KeyC' ||
          e.key === 'c' ||
          e.key === 'C') &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.defaultPrevented &&
        !inField &&
        store.getState().flow === 'playing'
      ) {
        setInventory(!overlay.isOpen('inventory'));
        rerender();
        e.preventDefault();
        e.stopImmediatePropagation?.();
        return;
      }
      if (
        (e.code === 'KeyK' || e.key === 'k' || e.key === 'K') &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.defaultPrevented &&
        !inField &&
        store.getState().flow === 'playing'
      ) {
        setSkillLoadout(!overlay.isOpen('skillLoadout'));
        rerender();
        e.preventDefault();
        e.stopImmediatePropagation?.();
        return;
      }
      if (
        (e.key === 'm' || e.key === 'M') &&
        !e.defaultPrevented &&
        !inField &&
        store.getState().flow === 'playing'
      ) {
        overlay.send({ type: 'TOGGLE_LOCAL_MAP', returnFocusEl: activeTriggerEl() });
        rerender();
        e.preventDefault();
        return;
      }
      if (
        (e.key === 'n' || e.key === 'N') &&
        !e.defaultPrevented &&
        !inField &&
        store.getState().flow === 'playing'
      ) {
        overlay.send({ type: 'TOGGLE_WORLD_MAP', returnFocusEl: activeTriggerEl() });
        rerender();
        e.preventDefault();
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (!goBack(e.repeat)) return;
      e.preventDefault();
      e.stopPropagation();
    };

    function goBack(repeat = false) {
      const action = menus.escape(repeat);
      if (action === 'pop') dismissActiveOverlay('escape');
      else if (action !== 'ignore') intents.flow(action);
      else return repeat;
      return true;
    }

    return {
      menuAction(action) {
        if (!settings.isCapturingKeybind())
          menuInput(activeOverlayElement(overlay.state) ?? menus.rootElement, action, goBack);
      },
      capturesInput() {
        const s = store.getState();
        const field = typeof document !== 'undefined' ? document.activeElement : null;
        const typing =
          field != null &&
          typeof field === 'object' &&
          (field as { tagName?: string }).tagName === 'INPUT' &&
          (field as HTMLInputElement).type === 'text';
        const inCollapse = (s.collapsePhase ?? 'idle') !== 'idle';
        return overlay.capturesInput(s.flow, { collapseActive: inCollapse, typing });
      },
    };
  }
  return {
    connect,
    dispose() {
      handleKeyDown = null;
      handleDocClick = null;
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onWindowKeyDown, true);
      }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('click', onDocumentClick, true);
      }
    },
  };
}
