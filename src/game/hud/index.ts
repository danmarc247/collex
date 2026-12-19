/**
 * HUD entry point: wires the store to the parts, owns the overlay open states (inventory,
 * settings) and the one keyboard rule the HUD owns: Escape.
 *
 * Esc order: settings, station panel, inventory, then pause (playing) or resume (paused).
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { HudIntents, HudState } from './state';
import { DEFAULT_SETTINGS } from './state';
import './hud.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans/latin-ext-400.css';
import '@fontsource/noto-sans/latin-ext-700.css';
import '@fontsource/noto-sans/greek-400.css';
import '@fontsource/noto-sans/greek-700.css';
import { cancelPanelMotion } from '../../engine/motion';
import { createBarks } from './barks';
import { createBars, createMeters } from './bars';
import { createCollapseOverlay } from './collapse';
import { createConversation } from './conversation';
import { createCurrencies, createPlace, createStims, createStreak } from './currencies';
import { createDebugAtlas } from './debugAtlas';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { createDecayFx } from './effects';
import { createEnemyBars, createFloats, createLoot } from './floats';
import { createHints } from './hints';
import { createHotbar } from './hotbar';
import { createInventory } from './inventory';
import { createDead, createPause, createTitle } from './menus';
import { createMinimap } from './minimap';
import { createOverlayController } from './overlayMachine';
import type { Part } from './part';
import { createPrompt } from './prompt';
import { createSettings } from './settings';
import { createStationPanel } from './stations/index';
import { createUi } from './ui';
import { createWorldMap } from './worldMap';

export function initialHudState(): HudState {
  const equipped = { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null };
  return {
    flow: 'title',
    scene: 'hub',
    place: '',
    depth: 0,
    hp: 100,
    hpMax: 100,
    energy: 100,
    energyMax: 100,
    compliance: 0,
    friction: 0,
    streak: 0,
    stims: 0,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    kills: 0,
    items: [],
    equipped,
    sheet: {},
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
    map: { w: 0, h: 0, tiles: [], rev: 0 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    conversation: null,
    collapsePhase: 'idle',
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS },
    fps: 0,
  };
}

export function createHudStore(): StoreApi<HudState> {
  return createStore<HudState>(() => initialHudState());
}

export interface Hud {
  dispose(): void;
  /** True while a menu, panel or text field owns keyboard and mouse. */
  capturesInput(): boolean;
  toggleInventory(open?: boolean): void;
}

export function createHud(root: HTMLElement, store: StoreApi<HudState>, intents: HudIntents): Hud {
  const ui = createUi(intents);
  const el = h('div', { class: 'hud', 'data-testid': 'hud-root' });
  root.append(el);

  // Playing layer (always mounted, hidden outside play and pause).
  const decayFx = createDecayFx();
  const bars = createBars();
  const meters = createMeters();
  const currencies = createCurrencies();
  const stims = createStims();
  const place = createPlace();
  const streak = createStreak();
  const minimap = createMinimap({ onOpenAtlas: () => openAtlas() });
  const prompt = createPrompt();
  const barks = createBarks();
  const conversation = createConversation(ui, intents);
  const collapseOverlay = createCollapseOverlay(intents);
  const hints = createHints();
  const hotbar = createHotbar(intents);
  const floats = createFloats();
  const enemyBars = createEnemyBars();
  const loot = createLoot();
  const fps = h('div', { class: 'fps', hidden: true });

  const playing = h('div', { class: 'layer-play' });
  const bl = h('div', { class: 'zone zone-bl' }, bars.el, meters.el, stims.el);
  const tl = h('div', { class: 'zone zone-tl' }, currencies.el, streak.el);
  const tc = h('div', { class: 'zone zone-tc' }, place.el);
  const tr = h('div', { class: 'zone zone-tr' }, minimap.el, fps);
  const bc = h('div', { class: 'zone zone-bc' }, prompt.el, conversation.el, barks.el, hotbar.el, hints.el);
  playing.append(loot.el, enemyBars.el, floats.el, bl, tl, tc, tr, bc);
  const parts: Part[] = [
    decayFx,
    bars,
    meters,
    currencies,
    stims,
    place,
    streak,
    minimap,
    prompt,
    conversation,
    barks,
    hotbar,
    hints,
    enemyBars,
    floats,
    loot,
  ];

  // Overlay state kept by the HUD via XState v5 overlay machine.
  const overlay = createOverlayController();
  const isInventoryOpen = () => overlay.state === 'inventory';
  const isSettingsOpen = () => overlay.state === 'settings';
  let flow = store.getState().flow;
  let station = store.getState().openStation;

  const settings = createSettings(ui, intents, () => {
    ui.sound('close');
    setSettings(false);
    rerender();
  });
  const inventory = createInventory(ui, intents, () => {
    ui.sound('close');
    setInventory(false);
    rerender();
  });
  const stationPanel = createStationPanel(ui, intents);
  const title = createTitle(ui, intents, () => {
    ui.sound('open');
    setSettings(true);
    rerender();
  });
  const pause = createPause(ui, intents, () => {
    setSettings(true);
    rerender();
  });
  const dead = createDead(ui, intents);
  const debugAtlas = createDebugAtlas(intents);
  const worldMap = createWorldMap(intents);
  el.append(
    decayFx.el,
    playing,
    debugAtlas.triggerBtn,
    inventory.dialog.el,
    stationPanel.dialog.el,
    title.el,
    pause.el,
    dead.dialog.el,
    settings.dialog.el,
    worldMap.dialog.el,
    debugAtlas.dialog.el,
    collapseOverlay.el,
  );

  let prevOverlay = overlay.state;
  const unsubscribeOverlay = overlay.subscribe((next) => {
    if (next === prevOverlay) return;
    const prev = prevOverlay;
    prevOverlay = next;
    if (prev === 'inventory' && next !== 'inventory') inventory.setOpen(false);
    if (next === 'inventory') {
      inventory.setOpen(true);
      inventory.update(store.getState());
    }
    if (prev === 'settings' && next !== 'settings') settings.setOpen(false);
    if (next === 'settings') settings.setOpen(true);
  });

  function setInventory(open: boolean): void {
    if (open) {
      if (store.getState().openStation) intents.openStation(null);
      if (worldMap.isOpen()) worldMap.setOpen(false);
      if (minimap.isExpanded()) minimap.setExpanded(false);
    }
    overlay.send({ type: 'TOGGLE_INVENTORY', open });
  }
  const rerender = () => render(store.getState());
  function setSettings(open: boolean): void {
    overlay.send({ type: 'TOGGLE_SETTINGS', open });
  }

  function render(s: HudState): void {
    if (s.flow !== flow) {
      // Overlays do not outlive the flow they belong to.
      if (s.flow !== 'playing') overlay.send({ type: 'FLOW_LEFT_PLAY' });
      if (s.flow === 'playing' || s.flow === 'dead') setSettings(false);
      flow = s.flow;
    }
    station = s.openStation;
    const inPlay = s.flow === 'playing' || s.flow === 'paused';
    setHidden(playing, !inPlay);
    toggleClass(el, 'is-paused', s.flow === 'paused');
    setStyle(el, '--hud-scale', String(s.settings.textScale));
    toggleClass(el, 'reduced-motion', s.settings.reducedMotion);
    setAttr(el, 'data-decay', s.decay > 0.8 ? 'high' : s.decay >= 0.35 ? 'mid' : 'low');
    if (inPlay) for (const p of parts) p.update(s);
    else decayFx.update(s);
    setHidden(fps, !(s.fps > 0));
    if (s.fps > 0) setText(fps, `${Math.round(s.fps)} fps`);

    const settingsOpen = isSettingsOpen();
    title.setOpen(s.flow === 'title' && !settingsOpen);
    pause.setOpen(s.flow === 'paused' && !settingsOpen);
    dead.dialog.setOpen(s.flow === 'dead');
    dead.update(s);
    inventory.update(s);
    stationPanel.update(inPlay && s.flow === 'playing' ? s : { ...s, openStation: null });
    settings.update(s);
    settings.setOpen(settingsOpen);
    worldMap.update(s);
    debugAtlas.update(s);
    collapseOverlay.update(s);
  }

  const isTestMode =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('test') === '1';

  /** `[ATLAS N]` quick switch: close the Local Map, then open the atlas. */
  function openAtlas(): void {
    minimap.setExpanded(false);
    worldMap.setOpen(true);
  }

  function onKeyDown(e: KeyboardEvent): void {
    // Tab inside a debug-view search box moves focus as usual; F9 always toggles.
    const inDebugField =
      e.key === 'Tab' &&
      e.target instanceof HTMLElement &&
      (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') &&
      debugAtlas.dialog.el.contains(e.target);
    if (!isTestMode && !inDebugField && (e.key === 'Tab' || e.key === 'F9')) {
      debugAtlas.toggle();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (
      (e.key === 'm' || e.key === 'M') &&
      !e.defaultPrevented &&
      store.getState().flow === 'playing' &&
      !isInventoryOpen() &&
      !isSettingsOpen() &&
      !debugAtlas.isOpen()
    ) {
      // The Local Map and the World Sector Atlas are never open together.
      if (worldMap.isOpen()) worldMap.setOpen(false);
      if (store.getState().openStation) intents.openStation(null);
      minimap.toggleExpanded();
      e.preventDefault();
      return;
    }
    if (
      (e.key === 'n' || e.key === 'N') &&
      !e.defaultPrevented &&
      store.getState().flow === 'playing' &&
      !isInventoryOpen() &&
      !isSettingsOpen() &&
      !debugAtlas.isOpen()
    ) {
      if (!worldMap.isOpen()) {
        minimap.setExpanded(false);
        if (store.getState().openStation) intents.openStation(null);
      }
      worldMap.toggle();
      e.preventDefault();
      return;
    }
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const s = store.getState();
    if (debugAtlas.isOpen()) {
      debugAtlas.setOpen(false);
    } else if (worldMap.isOpen()) {
      worldMap.setOpen(false);
    } else if (minimap.isExpanded()) {
      ui.sound('close');
      minimap.setExpanded(false);
    } else if (isSettingsOpen()) {
      intentsClose(() => overlay.send({ type: 'CLOSE' }));
    } else if (conversation.isOpen()) {
      conversation.close();
    } else if (station && station !== 'exit' && s.flow === 'playing') {
      ui.sound('close');
      intents.openStation(null);
    } else if (isInventoryOpen()) {
      intentsClose(() => overlay.send({ type: 'CLOSE' }));
    } else if (s.flow === 'playing') {
      intents.flow('pause');
    } else if (s.flow === 'paused') {
      intents.flow('resume');
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  function intentsClose(fn: () => void): void {
    ui.sound('close');
    fn();
    rerender();
  }
  // Capture phase so the game's own Esc handler never double-fires on a closed panel.
  window.addEventListener('keydown', onKeyDown, true);

  const unsubscribe = store.subscribe(render);
  render(store.getState());

  return {
    dispose() {
      unsubscribe();
      unsubscribeOverlay();
      overlay.dispose();
      window.removeEventListener('keydown', onKeyDown, true);
      barks.dispose?.();
      minimap.dispose?.();
      conversation.dispose?.();
      debugAtlas.dispose();
      for (const b of el.querySelectorAll<HTMLElement>('.dlg-body')) cancelPanelMotion(b);
      el.remove();
    },
    capturesInput() {
      const s = store.getState();
      const field = document.activeElement;
      const typing = field instanceof HTMLInputElement && field.type === 'text';
      const inConv = s.conversation != null && s.conversation.choices.length > 0;
      const inCollapse = (s.collapsePhase ?? 'idle') !== 'idle';
      return (
        s.flow !== 'playing' ||
        isInventoryOpen() ||
        (s.openStation !== null && s.openStation !== 'exit') ||
        isSettingsOpen() ||
        worldMap.isOpen() ||
        debugAtlas.isOpen() ||
        inConv ||
        inCollapse ||
        typing
      );
    },
    toggleInventory(open) {
      if (store.getState().flow !== 'playing') return;
      const next = open ?? !isInventoryOpen();
      setInventory(next);
      rerender();
    },
  };
}
