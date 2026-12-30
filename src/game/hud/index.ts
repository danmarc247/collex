/** Synchronizes the HUD and its mutually exclusive overlays through overlayMachine. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { activeTriggerEl } from './focusTargets';
import { createSaveWarning } from './saveWarning';
import type { HudIntents, HudState } from './state';
import './skinTokens.css';
import './hud.css';
import './actionDock.css';
import './menus/stack.css';
import './fonts.css';
import { listUiSkins } from '../contracts/skinRegistry';
import type { Hud, OutpostPanelCallbacks } from './contracts';
import { createDebugAtlas } from './debugAtlas';
import { createModalBackdrop } from './dialog';
import { h, setAttr, setHidden, setText } from './dom';
import { createGuideController } from './guide/toast';
import type { HudPanel } from './hudKeys';
import { initialHudState } from './initialState';
import { createInventory } from './inventory';
import {
  resolveControlsHelp as createLazyControlsHelp,
  resolveOutpostPanels as createLazyOutpostPanels,
  resolveSkillLoadoutPanel as createLazySkillLoadoutPanel,
  resolveStationPanel as createLazyStationPanel,
  resolveWorldMap as createLazyWorldMap,
} from './lazyPanelCache';
import { scheduleLazyPanelWarm } from './lazyPanels';
import { lootFilterTab } from './lootFilterScreen';
import { enterPanel, leavePanel } from './menuMotion';
import { createDead } from './menus/dead';
import { createDeferredTitle } from './menus/deferredTitle';
import { createPause } from './menus/pause';
import { createStackView } from './menus/stack';
import { captureOverlayInput } from './overlayInput';
import {
  createOverlayController,
  isOutpostPanel,
  type OutpostPanelKind,
  type OverlayState,
} from './overlayMachine';
import { createPlayLayer } from './playLayer';
import { bindRootPresentation } from './rootPresentation';
import { createSettings } from './settings';
import { createSlowNotice } from './slowNotice';
import { createUi } from './ui';

export type { Hud, OutpostPanelCallbacks } from './contracts';
export type { OutpostPanelKind } from './overlayMachine';
export type { ScreenBox } from './screenBox';
export { initialHudState };

const isStationPanelKind = (kind: HudState['openStation']): boolean => kind !== null && kind !== 'exit';

export function createHudStore(): StoreApi<HudState> {
  return createStore<HudState>(initialHudState);
}

/** Creates an isolated vanilla Zustand store (used by the Library Lab). */
export function createDebugStore<T>(init: () => T): StoreApi<T> {
  return createStore<T>(init);
}

export function createHud(
  root: HTMLElement,
  store: StoreApi<HudState>,
  intents: HudIntents,
  outpostCallbacks?: OutpostPanelCallbacks,
): Hud {
  const el = h('div', { class: 'hud', 'data-testid': 'hud-root', 'data-overlay': 'none' });
  const ac = new AbortController();
  const ui = createUi(intents, el, ac.signal);
  root.append(el);
  const showSaveWarning = createSaveWarning(el);

  const overlay = createOverlayController();
  const syncPresentation = bindRootPresentation(el, ac.signal);
  const capture = captureOverlayInput(ac.signal);

  let dismissActiveOverlay: (reason: 'escape' | 'backdrop') => void = () => {};
  const backdrop = createModalBackdrop(null, {
    onDismiss: () => dismissActiveOverlay('backdrop'),
  });

  const debugAtlas = createDebugAtlas(intents, createDebugStore);
  const playLayer = createPlayLayer({
    debugTrigger: debugAtlas.triggerBtn,
    ui,
    intents,
    backdrop,
    overlay,
    menusOpen: () => !menus.empty,
    openAtlas,
    onToggleSkillLoadout: () => togglePlayPanel('skillLoadout'),
  });
  const { decayFx, playing, overlayZone, slotRegistry, minimap, conversation, collapseOverlay, fps } =
    playLayer;
  const mustAnswer = (): boolean => {
    const s = store.getState();
    return (
      conversation.isMustAnswer() ||
      (s.flow === 'playing' && s.conversation?.mustAnswer === true && s.conversation.choices.length > 0)
    );
  };
  let flow = store.getState().flow;
  let prevSettings: HudState['settings'] | null = null;
  let prevBarks: HudState['barks'] | null = null;
  let prevSkin: ReturnType<typeof listUiSkins> | null = null;
  let prevStoreStation: HudState['openStation'] = null;
  let prevWantsStation = false;
  let suppressStationIntent = false;

  const settings = createSettings(ui, intents, () => {
    ui.sound('close');
    setSettings(false);
    rerender();
  });
  settings.registerTab(lootFilterTab);
  const inventory = createInventory(ui, intents, () => {
    ui.sound('close');
    setInventory(false);
    rerender();
  });
  const skillLoadoutPanel = createLazySkillLoadoutPanel({
    onAssignSkill: (slot, skillId) => intents.command({ type: 'assign_skill', slot, skillId }),
    onSwapSlots: (slotA, slotB) => intents.command({ type: 'swap_skill_slots', a: slotA, b: slotB }),
    onClose: () => {
      ui.sound('close');
      setSkillLoadout(false);
      rerender();
    },
    onUiSound: (name) => ui.sound(name),
  });

  const outpost = createLazyOutpostPanels(
    el,
    intents,
    (kind) => setOutpostPanel(kind, false),
    outpostCallbacks,
  );
  const { stashPanel, hubBountyPanel, telemetryWallPanel, calibrationBenchPanel } = outpost;
  const stationPanel = createLazyStationPanel(ui, intents);
  const title = createDeferredTitle(ui, intents, () => {
    setSettings(true);
    rerender();
  });
  const controlsHelp = createLazyControlsHelp();
  const openSettingsFromPause = () => setSettings(true);
  const slowNotice = createSlowNotice(ui, intents);
  slotRegistry.register(slowNotice.widget);
  let openGuideFromPause = () => {};
  const pause = createPause(ui, intents, openSettingsFromPause, controlsHelp.el, slowNotice.menuEl, () =>
    openGuideFromPause(),
  );
  const dead = createDead(ui, intents);
  const worldMap = createLazyWorldMap(intents);
  const guide = createGuideController({
    hostEl: el,
    overlay,
    ui,
    signal: ac.signal,
    dockGuideBtn: playLayer.actionDock.guideBtn,
    onUnreadChange: (count) => pause.setGuideUnread(count),
    rerender: () => render(store.getState()),
    canOpen: () => !mustAnswer(),
  });
  openGuideFromPause = () => guide.open();
  el.append(
    decayFx.el,
    playing,
    overlayZone,
    guide.toastEl,
    debugAtlas.triggerBtn,
    backdrop.el,
    inventory.dialog.el,
    skillLoadoutPanel.el,
    stationPanel.dialog.el,
    stashPanel.el,
    hubBountyPanel.el,
    telemetryWallPanel.el,
    calibrationBenchPanel.el,
    title.el,
    pause.el,
    dead.dialog.el,
    settings.dialog.el,
    worldMap.dialog.el,
    debugAtlas.dialog.el,
    collapseOverlay.el,
  );

  const menus = createStackView(el, { title, pause, dead: dead.dialog }, backdrop);
  setAttr(el, 'data-menu-stack', '');
  const syncOverlayAttributes = (state: OverlayState): void => {
    setAttr(el, 'data-overlay', state);
    menus.sync(store.getState().flow, state);
  };

  const overlayElements: Partial<Record<OverlayState, () => HTMLElement | null>> = {
    inventory: () => inventory.dialog.el,
    skillLoadout: () => skillLoadoutPanel.dialogEl,
    station: () => stationPanel.dialog.el,
    localMap: () => minimap.overlay.el,
    worldMap: () => worldMap.dialog.el,
    settings: () => settings.dialog.el,
    guide: () => guide.getDialogEl(),
    conversation: () => conversation.el,
    debug: () => debugAtlas.dialog.el,
  };
  const activeOverlayElement = (state: OverlayState): HTMLElement | null =>
    overlayElements[state]?.() ?? (isOutpostPanel(state) ? outpost.outpostPanelByKind(state).el : null);

  let prevOverlay: OverlayState = overlay.state;
  let lastReturnFocus: HTMLElement | null = null;
  const unsubscribeOverlay = overlay.subscribe((next, ctx) => {
    if (ctx.returnFocusEl) lastReturnFocus = ctx.returnFocusEl;
    if (next === prevOverlay) return;
    const prev = prevOverlay;
    prevOverlay = next;
    if (next !== 'none') intents.stopWaypointTravel?.();
    if (isOutpostPanel(prev))
      outpost.hideOutpostPanel(prev, next === 'none' && store.getState().flow === 'playing');
    syncOverlayAttributes(next);

    if (prev === 'inventory') inventory.setOpen(false);
    else if (prev === 'skillLoadout') skillLoadoutPanel.update(store.getState(), false);
    else if (prev === 'settings') settings.setOpen(false);
    else if (prev === 'guide') guide.setOpen(false);
    else if (prev === 'station') stationPanel.dialog.setOpen(false);
    else if (prev === 'localMap') minimap.setExpanded(false);
    else if (prev === 'worldMap') worldMap.setOpen(false);
    else if (prev === 'debug') debugAtlas.setOpen(false);
    else if (prev === 'conversation') {
      if (store.getState().flow === 'playing') conversation.close();
      else conversation.update(store.getState());
    }

    leavePanel(activeOverlayElement(prev));

    const s = store.getState();
    if (isOutpostPanel(next)) outpost.outpostPanelByKind(next).setVisible(true);
    else if (next === 'inventory') {
      inventory.setOpen(true);
      inventory.update(s);
    } else if (next === 'skillLoadout') skillLoadoutPanel.update(s, true);
    else if (next === 'settings') {
      settings.setOpen(true);
      settings.update(s);
    } else if (next === 'guide') guide.setOpen(true);
    else if (next === 'station') stationPanel.update(s);
    else if (next === 'localMap') minimap.setExpanded(true);
    else if (next === 'worldMap') {
      worldMap.update(s);
      worldMap.setOpen(true);
    } else if (next === 'debug') {
      debugAtlas.update(s);
      debugAtlas.setOpen(true);
    }
    if (next === 'localMap' || isOutpostPanel(next)) enterPanel(activeOverlayElement(next));

    if (next === 'none') {
      menus.restore();
      const restoreTarget = lastReturnFocus;
      lastReturnFocus = null;
      if (
        (prev === 'localMap' || (isOutpostPanel(prev) && s.flow === 'playing')) &&
        restoreTarget?.isConnected &&
        typeof restoreTarget.focus === 'function'
      ) {
        restoreTarget.focus({ preventScroll: true });
      }
    }

    if (prev === 'station' && !suppressStationIntent) {
      const st = store.getState().openStation;
      if (isStationPanelKind(st)) intents.openStation(null);
    }
  });

  const rerender = () => render(store.getState());
  const toggleWithFocus = (
    type: 'TOGGLE_INVENTORY' | 'TOGGLE_SKILL_LOADOUT' | 'TOGGLE_SETTINGS',
    open: boolean,
  ) => {
    if (mustAnswer()) return;
    overlay.send({ type, open, returnFocusEl: open ? activeTriggerEl() : undefined });
  };
  const setInventory = (open: boolean) => toggleWithFocus('TOGGLE_INVENTORY', open);
  const setSkillLoadout = (open: boolean) => togglePlayPanel('skillLoadout', open);
  const setSettings = (open: boolean) => toggleWithFocus('TOGGLE_SETTINGS', open);

  /** Opens or closes a panel of play, from a button or a binding. */
  function togglePlayPanel(kind: HudPanel, open?: boolean): void {
    if (store.getState().flow !== 'playing' || mustAnswer()) return;
    const next = open ?? !overlay.isOpen(kind);
    if (next && kind === 'skillLoadout' && (store.getState().training ?? 30) < 2) return;
    const returnFocusEl = next ? activeTriggerEl() : undefined;
    overlay.send({ type: 'TOGGLE', overlay: kind, open: next, returnFocusEl });
    rerender();
  }

  function setOutpostPanel(kind: OutpostPanelKind, open?: boolean): void {
    if (mustAnswer()) return;
    const s = store.getState();
    const next = open ?? !overlay.isOpen(kind);
    if (next === overlay.isOpen(kind) || (next && s.flow !== 'playing')) return;
    ui.sound(next ? 'open' : 'close');
    overlay.send({
      type: 'TOGGLE',
      overlay: kind,
      open: next,
      returnFocusEl: next && !isOutpostPanel(overlay.state) ? activeTriggerEl() : undefined,
    });
    rerender();
  }

  dismissActiveOverlay = (reason) => {
    if (!overlay.isOpen() || mustAnswer()) return;
    const wasConversation = overlay.isOpen('conversation');
    if (!wasConversation) ui.sound('close');
    overlay.send({ type: reason === 'escape' ? 'ESCAPE' : 'BACKDROP_CLICK' });
    rerender();
  };

  function closeStation() {
    suppressStationIntent = true;
    try {
      overlay.send({ type: 'TOGGLE_STATION', open: false });
    } finally {
      suppressStationIntent = false;
    }
  }

  const input = capture.connect({
    store,
    overlay,
    menus,
    settings,
    playLayer,
    debugAtlas,
    worldMap,
    stationDialog: stationPanel.dialog.el,
    ui,
    intents,
    activeOverlayElement,
    dismissActiveOverlay,
    setInventory,
    setSkillLoadout,
    closeStation,
    rerender,
  });

  function render(s: HudState): void {
    showSaveWarning(s.saveWarning);
    if (s.flow !== flow) {
      // Overlays do not outlive the flow they belong to.
      if (s.flow !== 'playing') overlay.send({ type: 'FLOW_LEFT_PLAY' });
      if ((s.flow === 'playing' || s.flow === 'dead') && overlay.isOpen('settings'))
        overlay.send({ type: 'TOGGLE_SETTINGS', open: false });
      flow = s.flow;
    }

    const wantsStation = s.flow === 'playing' && isStationPanelKind(s.openStation);
    if (wantsStation && !mustAnswer() && (!prevWantsStation || s.openStation !== prevStoreStation)) {
      if (!overlay.isOpen('station'))
        overlay.send({ type: 'TOGGLE_STATION', open: true, returnFocusEl: activeTriggerEl() });
    } else if (!wantsStation && prevWantsStation && overlay.isOpen('station')) closeStation();
    prevWantsStation = wantsStation;
    prevStoreStation = s.openStation;

    const inPlay = s.flow === 'playing' || s.flow === 'paused';
    setHidden(playing, !inPlay);
    syncPresentation(s);
    syncOverlayAttributes(overlay.state);

    playLayer.update(s, inPlay);

    if (s.flow === 'playing' && conversation.isOpen() && !overlay.isOpen('conversation')) {
      overlay.send({ type: 'TOGGLE_CONVERSATION', open: true, returnFocusEl: activeTriggerEl() });
    } else if (overlay.isOpen('conversation') && !conversation.isOpen()) {
      overlay.send({ type: 'TOGGLE_CONVERSATION', open: false });
    }

    setHidden(fps, !(s.fps > 0));
    if (s.fps > 0) setText(fps, `${Math.round(s.fps)} fps`);

    const paused = s.flow === 'paused';
    if (paused || pause.isOpen() || s.barks !== prevBarks) {
      prevBarks = s.barks;
      pause.update(s, paused);
    }
    controlsHelp.update(s.settings.bindings, paused);
    if (s.flow === 'dead') dead.update(s);
    inventory.update(s);
    skillLoadoutPanel.update(s, overlay.isOpen('skillLoadout'));
    if (overlay.isOpen('station')) stationPanel.update(s);
    else if (stationPanel.isOpen()) stationPanel.dialog.setOpen(false);
    const settingsOpen = overlay.isOpen('settings');
    const curSkin = listUiSkins();
    if (settingsOpen || s.settings !== prevSettings || curSkin !== prevSkin) {
      prevSettings = s.settings;
      prevSkin = curSkin;
      settings.update(s);
    }
    if (settingsOpen !== settings.isOpen()) settings.setOpen(settingsOpen);
    if (overlay.isOpen('worldMap')) worldMap.update(s);
    if (overlay.isOpen('debug') || debugAtlas.isOpen()) debugAtlas.update(s);
    guide.update(s);
    collapseOverlay.update(s);
    setAttr(el, 'data-collapse', (s.collapsePhase ?? 'idle') === 'idle' ? 'off' : 'on');
  }

  function openAtlas(): void {
    if (mustAnswer()) return;
    overlay.send({ type: 'OPEN', overlay: 'worldMap', returnFocusEl: activeTriggerEl() });
    rerender();
  }

  let disposed = false;
  const unsubscribe = store.subscribe(render);
  render(store.getState());
  const cancelWarm = scheduleLazyPanelWarm(
    [worldMap, outpost, stationPanel, skillLoadoutPanel, controlsHelp],
    ac.signal,
  );

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelWarm();
      unsubscribe();
      unsubscribeOverlay();
      overlay.dispose();
      backdrop.dispose();
      ac.abort();
      capture.dispose();
      try {
        slotRegistry.dispose();
      } finally {
        title.dispose();
        settings.dispose();
        inventory.dispose();
        playLayer.dispose();
        skillLoadoutPanel.dispose();
        outpost.dispose();
        controlsHelp.dispose();
        debugAtlas.dispose();
        guide.dispose();
        pause.dispose();
        for (const part of [dead, worldMap, stationPanel, debugAtlas]) part.dialog.dispose();
        leavePanel(el);
        el.remove();
      }
    },
    ...input,
    prepareFigure: inventory.prepareFigure,
    worldMapOpen: () => overlay.isOpen('worldMap'),
    registerWidget(widget) {
      const off = slotRegistry.register(widget);
      try {
        widget.update(store.getState(), null);
        return off;
      } catch (error) {
        off();
        throw error;
      }
    },
    listWidgets() {
      return slotRegistry.listWidgets();
    },
    registerOptionsTab(tab) {
      return settings.registerTab(tab);
    },
    openDebug() {
      if (mustAnswer()) return;
      overlay.send({ type: 'TOGGLE_DEBUG', open: true });
    },
    toggleInventory: (open) => togglePlayPanel('inventory', open),
    toggleSkillLoadout: (open) => togglePlayPanel('skillLoadout', open),
    toggleTacticalMap: (open) => togglePlayPanel('localMap', open),
    toggleWorldAtlas: (open) => togglePlayPanel('worldMap', open),
    toggleStash: (open) => setOutpostPanel('stash', open),
    toggleBounties: (open) => setOutpostPanel('bounty', open),
    toggleTelemetryWall: (open) => setOutpostPanel('telemetry', open),
    toggleCalibrationBench: (open) => setOutpostPanel('calibration', open),
    updateStash: (viewModel) => stashPanel.update(viewModel),
    updateBounties: (state, dossier, wings, outpost2, hubDepth) =>
      hubBountyPanel.update(state, dossier, wings, outpost2, hubDepth),
    updateTelemetryWall: (wall, debriefs, outpost2, hubDepth) =>
      telemetryWallPanel.update(wall, debriefs, outpost2, hubDepth),
    updateCalibrationBench: (viewModel) => calibrationBenchPanel.update(viewModel),
    setBountyNotice: (text) => hubBountyPanel.setNotice(text),
    setOutpostPanelCallbacks: (callbacks) => outpost.setCallbacks(callbacks),
    getActiveOutpostPanel: () => (isOutpostPanel(overlay.state) ? overlay.state : null),
  };
}

/** Pre-fetches the deferred title/roster module during cold boot without bypassing the HUD barrel. */
export function preloadTitleMenu(): Promise<unknown> {
  return import('./menus/title').catch(() => {});
}
