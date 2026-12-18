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
import '@fontsource/noto-sans/400.css';
import '@fontsource/noto-sans/700.css';
import { createBarks } from './barks';
import { createBars, createMeters } from './bars';
import { createChapterCard } from './card';
import { createCollapseCursor, createNewTake } from './collapse';
import { createConversation } from './conversation';
import { createCurrencies, createPlace, createStims, createStreak } from './currencies';
import { DECAY, decayLevel, flickers } from './decay';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { createEcho } from './echo';
import { createDecayFx } from './effects';
import { createFloats, createLoot } from './floats';
import { createHints } from './hints';
import { createInventory } from './inventory';
import { createDead, createPause, createTitle } from './menus';
import { createMinimap } from './minimap';
import type { Part } from './part';
import { createPrompt } from './prompt';
import { createSettings } from './settings';
import { createStationPanel } from './stations/index';
import { createUi } from './ui';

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
    card: null,
    echo: null,
    conversation: null,
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS },
    fps: 0,
    collapse: 'none',
    finaleOpen: false,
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
  const minimap = createMinimap();
  const prompt = createPrompt();
  const barks = createBarks();
  const card = createChapterCard();
  const echo = createEcho();
  const hints = createHints();
  const floats = createFloats();
  const loot = createLoot();
  const fps = h('div', { class: 'fps', hidden: true });

  const playing = h('div', { class: 'layer-play' });
  const bl = h('div', { class: 'zone zone-bl' }, bars.el, meters.el, stims.el);
  const tl = h('div', { class: 'zone zone-tl' }, currencies.el, streak.el);
  const tc = h('div', { class: 'zone zone-tc' }, place.el);
  const tr = h('div', { class: 'zone zone-tr' }, minimap.el, fps);
  const bc = h('div', { class: 'zone zone-bc' }, prompt.el, barks.el, hints.el);
  playing.append(loot.el, floats.el, bl, tl, tc, tr, bc, card.el);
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
    barks,
    card,
    hints,
    floats,
    loot,
  ];

  // Overlay state kept by the HUD.
  let inventoryOpen = false;
  let settingsOpen = false;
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
  const conversation = createConversation(ui, intents); // story panel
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
  const cursor = createCollapseCursor();
  const newTake = createNewTake(ui, intents);
  el.append(
    decayFx.el,
    playing,
    inventory.dialog.el,
    stationPanel.dialog.el,
    conversation.el,
    title.el,
    pause.el,
    dead.dialog.el,
    settings.dialog.el,
    cursor.el,
    echo.el,
    newTake.el,
  );

  function setInventory(open: boolean): void {
    if (open === inventoryOpen) return;
    inventoryOpen = open;
    inventory.setOpen(open);
    if (open) inventory.update(store.getState());
  }
  const rerender = () => render(store.getState());
  function setSettings(open: boolean): void {
    if (open === settingsOpen) return;
    settingsOpen = open;
    settings.setOpen(open);
  }

  function render(s: HudState): void {
    if (s.flow !== flow) {
      // Overlays do not outlive the flow they belong to.
      if (s.flow !== 'playing') setInventory(false);
      if (s.flow === 'playing' || s.flow === 'dead') setSettings(false);
      flow = s.flow;
    }
    station = s.openStation;
    const inPlay = s.flow === 'playing' || s.flow === 'paused';
    // The Collapse: every HUD text gives way to the cursor, then to nothing.
    const collapsing = s.collapse !== 'none';
    setHidden(playing, !inPlay || collapsing);
    cursor.update(s);
    echo.update(s);
    toggleClass(el, 'is-paused', s.flow === 'paused');
    setStyle(el, '--hud-scale', String(s.settings.textScale));
    toggleClass(el, 'reduced-motion', s.settings.reducedMotion);
    const level = decayLevel(s.decay);
    setAttr(el, 'data-decay', level === 3 ? 'high' : level >= 1 ? 'mid' : 'low');
    setAttr(el, 'data-decay-level', String(level));
    const flicker = flickers(s.decay, s.settings.reducedMotion);
    toggleClass(el, 'decay-flicker-2', flicker && level === 2);
    toggleClass(el, 'decay-flicker-3', flicker && level === 3);
    setStyle(el, '--flicker-cycle', `${DECAY.flickerCycleSeconds[level]}s`);
    if (inPlay) for (const p of parts) p.update(s);
    else decayFx.update(s);
    setHidden(fps, !(s.fps > 0));
    if (s.fps > 0) setText(fps, `${Math.round(s.fps)} fps`);

    title.setOpen(s.flow === 'title' && !settingsOpen && s.collapse !== 'done');
    newTake.setOpen(s.flow === 'title' && s.collapse === 'done');
    pause.setOpen(s.flow === 'paused' && !settingsOpen);
    dead.dialog.setOpen(s.flow === 'dead');
    dead.update(s);
    inventory.update(s);
    conversation.update(collapsing ? { ...s, conversation: null } : s);
    // The vendor panel waits behind a story conversation and comes back when it ends.
    stationPanel.update(
      inPlay && s.flow === 'playing' && !conversationOpen(s) ? s : { ...s, openStation: null },
    );
    settings.update(s);
    settings.setOpen(settingsOpen);
  }

  const conversationOpen = (s: HudState) => s.flow === 'playing' && s.conversation !== null;

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const s = store.getState();
    if (settingsOpen) {
      intentsClose(() => setSettings(false));
    } else if (conversationOpen(s) && s.conversation?.choices.length === 0) {
      // A finished conversation closes with Esc; one with replies waits for an answer (Esc pauses).
      ui.sound('close');
      intents.chooseStory?.(0);
    } else if (conversationOpen(s)) {
      intents.flow('pause');
    } else if (station && station !== 'exit' && s.flow === 'playing') {
      ui.sound('close');
      intents.openStation(null);
    } else if (inventoryOpen) {
      intentsClose(() => setInventory(false));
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
      window.removeEventListener('keydown', onKeyDown, true);
      barks.dispose?.();
      card.dispose();
      echo.dispose();
      conversation.dispose();
      el.remove();
    },
    capturesInput() {
      const s = store.getState();
      const field = document.activeElement;
      const typing = field instanceof HTMLInputElement && field.type === 'text';
      return (
        s.flow !== 'playing' ||
        inventoryOpen ||
        (s.openStation !== null && s.openStation !== 'exit') ||
        conversationOpen(s) ||
        settingsOpen ||
        typing
      );
    },
    toggleInventory(open) {
      if (store.getState().flow !== 'playing') return;
      setInventory(open ?? !inventoryOpen);
      rerender();
    },
  };
}
