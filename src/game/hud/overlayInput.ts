import { dispatchAutoplayToggle } from '../contracts/autoplayBridge';
import {
  createRapidDebugRevealDetector,
  DEBUG_TRIGGER_KEY,
  debugViewAvailable,
  isDebugButtonRevealed,
  revealDebugButton,
} from '../contracts/debugAccess';
import type { Hud } from './contracts';
import type { createDebugAtlas } from './debugAtlas';
import { activeTriggerEl, isFormFieldTarget, isInsideNode } from './focusTargets';
import { hudPanelOfKey } from './hudKeys';
import { menuInput } from './menus/keyboard';
import type { createStackView } from './menus/stack';
import { createOutsidePress } from './outsidePress';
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
  }: InputTargets): Pick<Hud, 'menuAction' | 'capturesInput' | 'panelOpen'> {
    const { minimap, conversation, actionDock } = playLayer;
    const isMustAnswer = (): boolean => {
      if (conversation.isMustAnswer?.()) return true;
      const s = store.getState();
      return s.flow === 'playing' && s.conversation?.mustAnswer === true && s.conversation.choices.length > 0;
    };
    const minimapRadarCanvas =
      typeof minimap.el.querySelector === 'function'
        ? minimap.el.querySelector<HTMLElement>('[data-testid="hud-minimap"]')
        : null;
    const hotbarGearBtn = actionDock.gearBtn;
    const hotbarSkillsBtn = actionDock.skillsBtn;
    const hotbarGuideBtn = actionDock.guideBtn;
    const debugKeysOn = debugViewAvailable();
    const rapidDebug = createRapidDebugRevealDetector();
    const press = createOutsidePress(() => overlay.state, signal);
    // Sync overlayMachine when sub-widgets close/toggle via their own internal buttons.
    minimap.el.addEventListener(
      'click',
      () => {
        if (isMustAnswer()) {
          if (minimap.isExpanded()) minimap.setExpanded(false);
          return;
        }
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
        if (isMustAnswer()) {
          if (debugAtlas.isOpen()) debugAtlas.setOpen(false);
          return;
        }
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
      if (e.defaultPrevented || !overlay.isOpen() || isMustAnswer()) return;
      const activeEl = activeOverlayElement(overlay.state);
      if (activeEl && isInsideNode(activeEl, e.target)) return;
      if (
        isInsideNode(debugAtlas.triggerBtn, e.target) ||
        isInsideNode(minimapRadarCanvas, e.target) ||
        isInsideNode(hotbarGearBtn, e.target) ||
        isInsideNode(hotbarSkillsBtn, e.target) ||
        isInsideNode(hotbarGuideBtn, e.target)
      ) {
        return;
      }
      if (press.dismisses(e, activeEl)) dismissActiveOverlay('backdrop');
    };

    handleKeyDown = (e: KeyboardEvent) => {
      if ((store.getState().collapsePhase ?? 'idle') !== 'idle') return;
      if (settings.isCapturingKeybind()) return;
      const lockedByConversation = isMustAnswer();
      // Outside form fields, tapping 0 three times rapidly reveals the hidden Debug button;
      // once revealed, pressing 0 (or F9) toggles Debug open/closed.
      const onTitle = store.getState().flow === 'title';
      const isDebugZero =
        (e.key === DEBUG_TRIGGER_KEY || e.code === 'Digit0') && !e.ctrlKey && !e.altKey && !e.metaKey;
      if (debugKeysOn && !isFormFieldTarget(e.target)) {
        if (
          !onTitle &&
          (e.code === 'Digit9' || e.key === '9') &&
          !e.shiftKey &&
          !e.ctrlKey &&
          !e.altKey &&
          !e.metaKey &&
          isDebugButtonRevealed()
        ) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) dispatchAutoplayToggle();
          return;
        }
        if (isDebugZero) {
          if (lockedByConversation) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (!isDebugButtonRevealed()) {
            if (!e.repeat && rapidDebug.tap(performance.now())) {
              revealDebugButton();
            }
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (!onTitle || overlay.isOpen('debug')) {
            overlay.send({ type: 'TOGGLE_DEBUG', returnFocusEl: activeTriggerEl() });
            rerender();
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
        if (e.key === 'F9' && isDebugButtonRevealed()) {
          if (lockedByConversation) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          overlay.send({ type: 'TOGGLE_DEBUG', returnFocusEl: activeTriggerEl() });
          rerender();
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }
      const flowNow = store.getState().flow;
      if (
        (flowNow === 'playing' || flowNow === 'paused') &&
        !e.defaultPrevented &&
        !isFormFieldTarget(e.target)
      ) {
        const panel = hudPanelOfKey(e, store.getState().settings.bindings);
        // Ctrl+K and the like belong to the browser, unless the modifier itself is the bound key.
        const chord = !/^(?:Control|Alt|Meta)/.test(e.code) && (e.ctrlKey || e.metaKey || e.altKey);
        if (lockedByConversation && panel) {
          if (!chord) {
            e.preventDefault();
            e.stopImmediatePropagation?.();
          }
          return;
        }
        if (panel === 'guide') {
          if (chord) {
            e.stopImmediatePropagation?.();
            return;
          }
          if (!e.repeat) {
            overlay.send({ type: 'TOGGLE_GUIDE', returnFocusEl: activeTriggerEl() });
            rerender();
            e.preventDefault();
            e.stopImmediatePropagation?.();
          }
          return;
        }
        if (flowNow === 'playing') {
          // A key the HUD takes must not reach the game, which would toggle the panel a second time.
          if (panel === 'localMap' || panel === 'worldMap') {
            overlay.send({
              type: panel === 'localMap' ? 'TOGGLE_LOCAL_MAP' : 'TOGGLE_WORLD_MAP',
              returnFocusEl: activeTriggerEl(),
            });
            rerender();
            e.preventDefault();
            e.stopImmediatePropagation?.();
            return;
          }
          if (panel && chord) {
            e.stopImmediatePropagation?.();
            return;
          }
          if (panel && !e.repeat) {
            if (panel === 'inventory') setInventory(!overlay.isOpen('inventory'));
            else setSkillLoadout(!overlay.isOpen('skillLoadout'));
            rerender();
            e.preventDefault();
            e.stopImmediatePropagation?.();
            return;
          }
        }
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (lockedByConversation) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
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
      menuAction(action, scroll) {
        if (settings.isCapturingKeybind()) return;
        const s = store.getState();
        if (action === 'pause' && overlay.state === 'none' && s.flow === 'paused') {
          intents.flow('resume');
          return;
        }
        if (action === 'toggleInventory' && overlay.isOpen('inventory')) {
          setInventory(false);
          rerender();
          return;
        }
        const root =
          s.collapsePhase === 'prompt'
            ? typeof document !== 'undefined'
              ? document.querySelector<HTMLElement>('[data-testid="collapse-overlay"]')
              : null
            : (activeOverlayElement(overlay.state) ?? menus.rootElement);
        menuInput(root, action, goBack, scroll);
      },
      panelOpen: () => overlay.isOpen() && !overlay.isOpen('conversation'),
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
