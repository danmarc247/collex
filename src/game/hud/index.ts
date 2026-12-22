/** Synchronizes the HUD and its mutually exclusive overlays through overlayMachine. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { createSaveWarning } from './saveWarning';
import type { HudIntents, HudState } from './state';
import { DEFAULT_SETTINGS } from './state';
import './skinTokens.css';
import './hud.css';
import './menu/stack.css';
import './skillLoadoutPanel.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans/latin-ext-400.css';
import '@fontsource/noto-sans/latin-ext-700.css';
import '@fontsource/noto-sans/greek-400.css';
import '@fontsource/noto-sans/greek-700.css';
import { cancelPanelMotion } from '../../engine/motion';
import { isReducedMotion } from '../../engine/reducedMotion';
import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../sim/content/contracts';
import type { DebriefBeaconsSnapshot, HubTelemetryWall } from '../../sim/npc/hubProgression';
import type { ChassisProfileId } from '../../sim/systems/chassisProfiles';
import type {
  HubBountiesState,
  Sector1DeploymentOption,
  Sector1ThreatDossier,
} from '../../sim/systems/hubBounties';
import type { EquippedItemsMap, SkillEligibilityResult } from '../../sim/systems/skills';
import { createActionDock } from './actionDock';
import { createBarks } from './barks';
import { createBars, createMeters } from './bars';
import { createBossHud } from './bossHud';
import { createCollapseOverlay } from './collapse';
import { createControlsHelp } from './controlsHelp';
import { createConversation } from './conversation';
import { createCurrencies, createPlace, createStreak } from './currencies';
import { debugViewAvailable } from './debugAccess';
import { createDebugAtlas } from './debugAtlas';
import { createModalBackdrop } from './dialog';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { createDecayFx } from './effects';
import { createEnemyBars, createFloats, createLoot } from './floats';
import { createHints } from './hints';
import { createHubBountyPanel, type HubBountyPanelCallbacks } from './hubBountyPanel';
import { createHubNameplates } from './hubLabels';
import { createInventory } from './inventory';
import { menuInput } from './menu/menuInput';
import { createStackView } from './menu/stackView';
import { createDead, createPause, createTitle } from './menus';
import { createMinimap } from './minimap';
import { createOverlayController, type OverlayState } from './overlayMachine';
import type { Part } from './part';
import { createPrologueBanner } from './prologueBanner';
import { createPrompt } from './prompt';
import { createProvingReadout } from './provingReadout';
import { CALM_SCREEN_MOTION, screenMotionStyle } from './screenMotion';
import { createSectorClearanceHud } from './sectorClearanceHud';
import { createSettings, type OptionsTabDefinition } from './settings';
import type { SkillBarViewModel } from './skillBar';
import { createSkillLoadoutPanel, type SkillLoadoutPanelState } from './skillLoadoutPanel';
import { applyReducedMotionAttr, applyUiSkin } from './skinRegistry';
import { createHudSlotRegistry, type HudSlotWidget, type HudSlotWidgetDescriptor } from './slotRegistry';
import { createStashPanel, type StashPanelCallbacks, type StashPanelViewModel } from './stashPanel';
import {
  type CalibrationBenchCallbacks,
  type CalibrationBenchPanel,
  type CalibrationBenchViewModel,
  createCalibrationBenchPanel,
} from './stations/calibrationBench';
import { createStationPanel } from './stations/index';
import { createStatusChips } from './statusChips';
import { createTelemetryWallPanel } from './telemetryWallPanel';
import { createUi } from './ui';
import { createWorldMap } from './worldMap';

function isStationPanelKind(kind: HudState['openStation']): boolean {
  return kind !== null && kind !== 'exit';
}
function isInsideNode(root: HTMLElement | null | undefined, target: EventTarget | null): boolean {
  if (!root || !target || typeof target !== 'object') return false;
  if (target === root) return true;
  return typeof root.contains === 'function' ? root.contains(target as Node) : false;
}

function activeTriggerEl(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement;
  if (!active || typeof active !== 'object' || active === document.body) return null;
  if (typeof HTMLElement !== 'undefined') return active instanceof HTMLElement ? active : null;
  return typeof (active as { focus?: unknown }).focus === 'function' ? (active as HTMLElement) : null;
}

function isFormFieldTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const tag = (target as { tagName?: string }).tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function buildSkillLoadoutPanelState(s: HudState, open: boolean): SkillLoadoutPanelState {
  const skills = s.skills as
    | (SkillBarViewModel & {
        readonly chassisProfileId?: ChassisProfileId;
        readonly eligibilityBySkillId?: Readonly<Record<string, SkillEligibilityResult>>;
      })
    | null
    | undefined;
  const slots = skills && 'slots' in skills && Array.isArray(skills.slots) ? skills.slots : [];
  const weaponClass = s.character?.weaponClass ?? s.equipped?.weapon?.weaponClass ?? 'Primary';
  return {
    open,
    slots,
    activeSlot: skills && 'activeSlot' in skills ? skills.activeSlot : -1,
    energy: s.energy,
    characterLevel: s.character?.level ?? 1,
    chassisProfileId: skills?.chassisProfileId,
    equipped: s.equipped as unknown as EquippedItemsMap,
    weaponClassName: weaponClass.toUpperCase(),
    secondaryLabel: 'HEAVY / ALT',
    dashLabel: 'DODGE',
    eligibilityBySkillId: skills?.eligibilityBySkillId,
  };
}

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
    ailments: null,
    passives: null,
    skills: null,
    boss: null,
    sectorClearance: null,
    proving: null,
    prologue: null,
    sector2: null,
    outpost2: null,
    fps: 0,
  };
}

export function createHudStore(): StoreApi<HudState> {
  return createStore<HudState>(() => initialHudState());
}

/** Creates an isolated vanilla Zustand store (used by the Library Lab). */
export function createDebugStore<T>(init: () => T): StoreApi<T> {
  return createStore<T>(init);
}

export type OutpostPanelKind = 'stash' | 'bounty' | 'telemetry' | 'calibration';

export interface OutpostPanelCallbacks {
  readonly stash?: StashPanelCallbacks;
  readonly bounty?: HubBountyPanelCallbacks;
  readonly telemetry?: { readonly onClose?: () => void };
  readonly calibration?: CalibrationBenchCallbacks;
}

export interface Hud {
  dispose(): void;
  /** True while a menu, panel or text field owns keyboard and mouse. */
  capturesInput(): boolean;
  worldMapOpen(): boolean;
  menuAction(action: Parameters<typeof menuInput>[1]): void;
  registerWidget(widget: HudSlotWidget<HudState>): () => void;
  listWidgets(): readonly HudSlotWidgetDescriptor[];
  registerOptionsTab(tab: OptionsTabDefinition): () => void;
  toggleInventory(open?: boolean): void;
  toggleSkillLoadout(open?: boolean): void;
  toggleStash(open?: boolean): void;
  toggleBounties(open?: boolean): void;
  toggleTelemetryWall(open?: boolean): void;
  toggleCalibrationBench(open?: boolean): void;
  updateStash(viewModel: StashPanelViewModel): void;
  updateBounties(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  /** Shows the outcome of a claim on the bounty board; null hides it. */
  setBountyNotice(text: string | null): void;
  updateTelemetryWall(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  updateCalibrationBench(viewModel: CalibrationBenchViewModel): void;
  setOutpostPanelCallbacks(callbacks: OutpostPanelCallbacks): void;
  getActiveOutpostPanel(): OutpostPanelKind | null;
}

export function createHud(
  root: HTMLElement,
  store: StoreApi<HudState>,
  intents: HudIntents,
  outpostCallbacks?: OutpostPanelCallbacks,
): Hud {
  const ui = createUi(intents);
  const el = h('div', { class: 'hud', 'data-testid': 'hud-root', 'data-overlay': 'none' });
  root.append(el);
  const showSaveWarning = createSaveWarning(el);

  const overlay = createOverlayController();
  const ac = new AbortController();
  let handleKeyDown: ((e: KeyboardEvent) => void) | null = null;
  let handleDocClick: ((e: Event) => void) | null = null;
  const onWindowKeyDown = (e: KeyboardEvent) => handleKeyDown?.(e);
  const onDocumentClick = (e: Event) => handleDocClick?.(e);

  // Register HUD capture listeners before sub-widgets so unified Escape / backdrop routing runs first.
  window.addEventListener('keydown', onWindowKeyDown, { capture: true, signal: ac.signal });
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', onDocumentClick, { capture: true, signal: ac.signal });
  }

  let dismissActiveOverlay: (reason: 'escape' | 'backdrop') => void = () => {};
  const backdrop = createModalBackdrop(null, {
    onDismiss: () => dismissActiveOverlay('backdrop'),
  });

  // Playing layer (always mounted, hidden outside play and pause).
  const decayFx = createDecayFx();
  const statusChips = createStatusChips();
  const bars = createBars();
  const meters = createMeters();
  const currencies = createCurrencies();
  const place = createPlace();
  const streak = createStreak();
  const minimap = createMinimap({ onOpenAtlas: () => openAtlas() });
  const prompt = createPrompt();
  const barks = createBarks();
  const conversation = createConversation(ui, intents, { backdropEl: backdrop.el });
  const collapseOverlay = createCollapseOverlay(intents);
  const hints = createHints();
  const actionDock = createActionDock(intents, {
    onToggleSkillLoadout: () => {
      if (store.getState().flow !== 'playing') return;
      setSkillLoadout(!overlay.isOpen('skillLoadout'));
      rerender();
    },
  });
  const floats = createFloats();
  const hubNames = createHubNameplates();
  const enemyBars = createEnemyBars();
  const loot = createLoot((id, wx, wz) => {
    if (intents.pickupDrop) intents.pickupDrop(id, wx, wz);
    else intents.command({ type: 'pickup_item', dropEntityId: id });
  });
  const fps = h('div', { class: 'fps', hidden: true });

  const playing = h('div', { class: 'layer-play' });
  const bl = h('div', { class: 'zone zone-bl' }, statusChips.el, bars.el, meters.el);
  const tl = h('div', { class: 'zone zone-tl' }, currencies.el, streak.el);
  const tc = h('div', { class: 'zone zone-tc' }, place.el);
  const sectorClearance = createSectorClearanceHud(tc);
  const bossHud = createBossHud(tc);
  const prologueBanner = createPrologueBanner(() => intents.skipPrologue?.());
  tc.append(prologueBanner.el);
  const provingReadout = createProvingReadout();
  setStyle(provingReadout.el, 'position', 'static');
  setStyle(provingReadout.el, 'top', 'auto');
  setStyle(provingReadout.el, 'right', 'auto');
  const tr = h('div', { class: 'zone zone-tr' }, minimap.el, fps, provingReadout.el);
  const bc = h(
    'div',
    { class: 'zone zone-bc' },
    prompt.el,
    conversation.el,
    barks.el,
    actionDock.el,
    hints.el,
  );
  const br = h('div', { class: 'zone zone-br' });
  const overlayZone = h('div', { class: 'zone zone-overlay' });
  playing.append(hubNames.el, loot.el, enemyBars.el, floats.el, bl, tl, tc, tr, bc, br);
  const slotRegistry = createHudSlotRegistry<HudState>({
    tl,
    tc,
    tr,
    bl,
    bc,
    br,
    overlay: overlayZone,
  });
  let prevHudState: HudState | null = null;
  const statusChipsPart: Part = {
    el: statusChips.el,
    update: (s) => statusChips.update(s.ailments, s.passives, s.sector2 ?? null),
    dispose: () => statusChips.dispose(),
  };
  let prevBoss: HudState['boss'];
  let prevSectorClearance: HudState['sectorClearance'];
  let prevProving: HudState['proving'] = null;
  const provingPart: Part = {
    el: provingReadout.el,
    update: (s) => {
      const next = s.proving ?? null;
      if (next === prevProving) return;
      prevProving = next;
      if (next === null) {
        provingReadout.setVisible(false);
      } else {
        provingReadout.update(next);
        provingReadout.setVisible(true);
      }
    },
    dispose: () => provingReadout.dispose(),
  };
  const sectorClearancePart: Part = {
    el: sectorClearance.el,
    update: (s) => {
      const next = s.sectorClearance ?? null;
      if (next === prevSectorClearance) return;
      prevSectorClearance = next;
      sectorClearance.update(next);
    },
    dispose: () => sectorClearance.dispose(),
  };
  const bossHudPart: Part = {
    el: bossHud.el,
    update: (s) => {
      const next = s.boss ?? null;
      if (next === prevBoss) return;
      prevBoss = next;
      bossHud.update(next);
    },
    dispose: () => bossHud.dispose(),
  };
  const parts: Part[] = [
    decayFx,
    statusChipsPart,
    bars,
    meters,
    currencies,
    place,
    sectorClearancePart,
    bossHudPart,
    prologueBanner,
    streak,
    minimap,
    provingPart,
    prompt,
    conversation,
    barks,
    actionDock,
    hints,
    hubNames,
    enemyBars,
    floats,
    loot,
  ];

  let flow = store.getState().flow;
  let prevStoreStation: HudState['openStation'] = null;
  let prevWantsStation = false;
  let suppressStationIntent = false;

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
  const skillLoadoutPanel = createSkillLoadoutPanel({
    onAssignSkill: (slot, skillId) => intents.command({ type: 'assign_skill', slot, skillId }),
    onSwapSlots: (slotA, slotB) => intents.command({ type: 'swap_skill_slots', a: slotA, b: slotB }),
    onClose: () => {
      ui.sound('close');
      setSkillLoadout(false);
      rerender();
    },
    onUiSound: (name) => ui.sound(name),
  });
  let currentOutpostCallbacks: OutpostPanelCallbacks = outpostCallbacks ?? {};
  let activeOutpostPanel: OutpostPanelKind | null = null;
  let outpostReturnFocus: HTMLElement | null = null;
  let closeOutpostFromWidget: (kind: OutpostPanelKind) => void = () => {};

  const stashPanel = createStashPanel(
    {
      onSelectTab: (tab) => currentOutpostCallbacks.stash?.onSelectTab?.(tab),
      onDeposit: (itemId) => currentOutpostCallbacks.stash?.onDeposit?.(itemId),
      onRecover: (id) => currentOutpostCallbacks.stash?.onRecover?.(id),
      onWithdraw: (tab, slot) => currentOutpostCallbacks.stash?.onWithdraw?.(tab, slot),
      onSaveLoadout: (slot) => currentOutpostCallbacks.stash?.onSaveLoadout?.(slot),
      onApplyLoadout: (slot) => currentOutpostCallbacks.stash?.onApplyLoadout?.(slot),
      onQuickPrep: () => currentOutpostCallbacks.stash?.onQuickPrep?.(),
      onBulkScrap: () => currentOutpostCallbacks.stash?.onBulkScrap?.(),
      onClose: () => closeOutpostFromWidget('stash'),
    },
    el,
  );
  const hubBountyPanel = createHubBountyPanel(
    {
      onClaim: (bountyId) => currentOutpostCallbacks.bounty?.onClaim?.(bountyId),
      onDeploySector2Zone: (zoneId: Sector2ZoneIdContract) => {
        if (currentOutpostCallbacks.bounty?.onDeploySector2Zone) {
          currentOutpostCallbacks.bounty.onDeploySector2Zone(zoneId);
          return;
        }
        intents.command({ type: 'deploy_sector2_zone', zoneId });
        closeOutpostFromWidget('bounty');
      },
      onClose: () => closeOutpostFromWidget('bounty'),
    },
    el,
  );
  const telemetryWallPanel = createTelemetryWallPanel({
    onClose: () => closeOutpostFromWidget('telemetry'),
    root: el,
    visible: false,
  });
  const calibrationBenchPanel: CalibrationBenchPanel = createCalibrationBenchPanel(
    {
      onApplyReconfiguration: (payload) =>
        currentOutpostCallbacks.calibration?.onApplyReconfiguration?.(payload),
      onSelectProfile: (profileId) => currentOutpostCallbacks.calibration?.onSelectProfile?.(profileId),
      onClose: () => closeOutpostFromWidget('calibration'),
      root: el,
      visible: false,
    },
    el,
  );

  const stationPanel = createStationPanel(ui, intents);
  const title = createTitle(ui, intents, () => {
    ui.sound('open');
    setSettings(true);
    rerender();
  });
  const controlsHelp = createControlsHelp();
  const openSettingsFromPause = () => setSettings(true);
  const pause = createPause(ui, intents, openSettingsFromPause, controlsHelp.el);
  const dead = createDead(ui, intents);
  const debugAtlas = createDebugAtlas(intents, createDebugStore);
  const worldMap = createWorldMap(intents);
  el.append(
    decayFx.el,
    playing,
    overlayZone,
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

  const minimapRadarCanvas =
    typeof minimap.el.querySelector === 'function'
      ? minimap.el.querySelector<HTMLElement>('[data-testid="hud-minimap"]')
      : null;
  const hotbarGearBtn = actionDock.gearBtn;
  const hotbarSkillsBtn = actionDock.skillsBtn;

  const outpostPanelByKind = (kind: OutpostPanelKind) => {
    switch (kind) {
      case 'stash':
        return stashPanel;
      case 'bounty':
        return hubBountyPanel;
      case 'telemetry':
        return telemetryWallPanel;
      case 'calibration':
        return calibrationBenchPanel;
    }
  };

  const menus = createStackView(el, { title, pause, dead: dead.dialog }, backdrop);
  setAttr(el, 'data-menu-stack', '');
  const syncOverlayAttributes = (state: OverlayState): void => {
    const effective = state !== 'none' ? state : (activeOutpostPanel ?? 'none');
    setAttr(el, 'data-overlay', effective);
    menus.sync(store.getState().flow, effective);
  };

  const closeActiveOutpostPanel = (restoreFocus: boolean, emitUserClose: boolean): void => {
    const prev = activeOutpostPanel;
    if (prev === null) return;
    activeOutpostPanel = null;
    outpostPanelByKind(prev).setVisible(false);
    if (emitUserClose) {
      if (prev === 'stash') currentOutpostCallbacks.stash?.onClose?.();
      else if (prev === 'bounty') currentOutpostCallbacks.bounty?.onClose?.();
      else if (prev === 'telemetry') currentOutpostCallbacks.telemetry?.onClose?.();
      else currentOutpostCallbacks.calibration?.onClose?.();
    }
    const target = outpostReturnFocus;
    outpostReturnFocus = null;
    if (restoreFocus && target?.isConnected && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
    syncOverlayAttributes(overlay.state);
  };

  closeOutpostFromWidget = (kind) => {
    if (activeOutpostPanel !== kind) return;
    ui.sound('close');
    closeActiveOutpostPanel(true, true);
    rerender();
  };

  function activeOverlayElement(state: OverlayState): HTMLElement | null {
    switch (state) {
      case 'inventory':
        return inventory.dialog.el;
      case 'skillLoadout':
        return skillLoadoutPanel.dialogEl;
      case 'station':
        return stationPanel.dialog.el;
      case 'localMap':
        return minimap.overlay.el;
      case 'worldMap':
        return worldMap.dialog.el;
      case 'settings':
        return settings.dialog.el;
      case 'conversation':
        return conversation.el;
      case 'debug':
        return debugAtlas.dialog.el;
      default:
        return activeOutpostPanel !== null ? outpostPanelByKind(activeOutpostPanel).el : null;
    }
  }

  let prevOverlay: OverlayState = overlay.state;
  let lastReturnFocus: HTMLElement | null = null;
  const unsubscribeOverlay = overlay.subscribe((next, ctx) => {
    if (ctx.returnFocusEl) lastReturnFocus = ctx.returnFocusEl;
    if (next === prevOverlay) return;
    const prev = prevOverlay;
    prevOverlay = next;
    if (next !== 'none' && activeOutpostPanel !== null) {
      closeActiveOutpostPanel(false, false);
    }
    syncOverlayAttributes(next);

    if (prev === 'inventory') inventory.setOpen(false);
    else if (prev === 'skillLoadout') {
      skillLoadoutPanel.update(buildSkillLoadoutPanelState(store.getState(), false));
    } else if (prev === 'settings') settings.setOpen(false);
    else if (prev === 'station') stationPanel.dialog.setOpen(false);
    else if (prev === 'localMap') minimap.setExpanded(false);
    else if (prev === 'worldMap') worldMap.setOpen(false);
    else if (prev === 'debug') debugAtlas.setOpen(false);
    else if (prev === 'conversation') {
      if (store.getState().flow === 'playing') conversation.close();
      else conversation.update(store.getState());
    }

    const s = store.getState();
    if (next === 'inventory') {
      inventory.setOpen(true);
      inventory.update(s);
    } else if (next === 'skillLoadout') {
      skillLoadoutPanel.update(buildSkillLoadoutPanelState(s, true));
    } else if (next === 'settings') {
      settings.setOpen(true);
      settings.update(s);
    } else if (next === 'station') {
      stationPanel.update(s);
    } else if (next === 'localMap') {
      minimap.setExpanded(true);
    } else if (next === 'worldMap') {
      worldMap.setOpen(true);
    } else if (next === 'debug') {
      debugAtlas.setOpen(true);
    }

    if (next === 'none') {
      menus.restore();
      const restoreTarget = lastReturnFocus;
      lastReturnFocus = null;
      if (prev === 'localMap' && restoreTarget?.isConnected && typeof restoreTarget.focus === 'function') {
        restoreTarget.focus({ preventScroll: true });
      }
    }

    if (prev === 'station' && !suppressStationIntent) {
      const st = store.getState().openStation;
      if (isStationPanelKind(st)) intents.openStation(null);
    }
  });

  function setInventory(open: boolean): void {
    overlay.send({ type: 'TOGGLE_INVENTORY', open, returnFocusEl: open ? activeTriggerEl() : undefined });
  }
  function setSkillLoadout(open: boolean): void {
    overlay.send({
      type: 'TOGGLE_SKILL_LOADOUT',
      open,
      returnFocusEl: open ? activeTriggerEl() : undefined,
    });
  }
  const rerender = () => render(store.getState());
  function setSettings(open: boolean): void {
    overlay.send({
      type: 'TOGGLE_SETTINGS',
      open,
      returnFocusEl: open ? activeTriggerEl() : undefined,
    });
  }

  function setOutpostPanel(kind: OutpostPanelKind, open?: boolean): void {
    const s = store.getState();
    const next = open ?? activeOutpostPanel !== kind;
    if (next && s.flow !== 'playing') return;
    if (!next) {
      if (activeOutpostPanel === kind) {
        ui.sound('close');
        closeActiveOutpostPanel(true, true);
        rerender();
      }
      return;
    }
    if (activeOutpostPanel === kind) return;
    if (overlay.isOpen()) {
      overlay.send({ type: 'CLOSE' });
    }
    if (activeOutpostPanel !== null) {
      closeActiveOutpostPanel(false, false);
    }
    outpostReturnFocus = activeTriggerEl();
    activeOutpostPanel = kind;
    outpostPanelByKind(kind).setVisible(true);
    ui.sound('open');
    syncOverlayAttributes(overlay.state);
    rerender();
  }

  dismissActiveOverlay = (reason) => {
    if (activeOutpostPanel !== null) {
      ui.sound('close');
      closeActiveOutpostPanel(true, true);
      rerender();
      return;
    }
    if (!overlay.isOpen()) return;
    const wasConversation = overlay.isOpen('conversation');
    if (!wasConversation) ui.sound('close');
    overlay.send({ type: reason === 'escape' ? 'ESCAPE' : 'BACKDROP_CLICK' });
    rerender();
  };

  // Sync overlayMachine when sub-widgets close/toggle via their own internal buttons.
  minimap.el.addEventListener('click', () => {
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
  });

  worldMap.dialog.el.addEventListener('click', () => {
    if (!worldMap.isOpen() && overlay.isOpen('worldMap')) {
      ui.sound('close');
      overlay.send({ type: 'TOGGLE_WORLD_MAP', open: false });
      rerender();
    }
  });

  debugAtlas.triggerBtn.addEventListener('click', () => {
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
  });

  debugAtlas.dialog.el.addEventListener('click', () => {
    if (!debugAtlas.isOpen() && overlay.isOpen('debug')) {
      ui.sound('close');
      overlay.send({ type: 'TOGGLE_DEBUG', open: false });
      rerender();
    }
  });

  conversation.el.addEventListener('click', () => {
    if (overlay.isOpen('conversation') && !conversation.isOpen()) {
      overlay.send({ type: 'TOGGLE_CONVERSATION', open: false });
      rerender();
    }
  });

  stationPanel.dialog.el.addEventListener('click', (e) => {
    const target = e.target as { closest?: (sel: string) => Element | null } | null;
    if (target?.closest?.('[data-key="st:close"]') && overlay.isOpen('station')) {
      suppressStationIntent = true;
      try {
        overlay.send({ type: 'TOGGLE_STATION', open: false });
      } finally {
        suppressStationIntent = false;
      }
      rerender();
    }
  });

  function render(s: HudState): void {
    showSaveWarning(s.saveWarning);
    if (s.flow !== flow) {
      // Overlays do not outlive the flow they belong to.
      if (s.flow !== 'playing') {
        overlay.send({ type: 'FLOW_LEFT_PLAY' });
        closeActiveOutpostPanel(false, false);
      }
      if ((s.flow === 'playing' || s.flow === 'dead') && overlay.isOpen('settings')) {
        overlay.send({ type: 'TOGGLE_SETTINGS', open: false });
      }
      flow = s.flow;
    } else if (s.flow !== 'playing' && activeOutpostPanel !== null) {
      closeActiveOutpostPanel(false, false);
    }

    const wantsStation = s.flow === 'playing' && isStationPanelKind(s.openStation);
    if (wantsStation && (!prevWantsStation || s.openStation !== prevStoreStation)) {
      if (!overlay.isOpen('station')) {
        overlay.send({ type: 'TOGGLE_STATION', open: true, returnFocusEl: activeTriggerEl() });
      }
    } else if (!wantsStation && prevWantsStation) {
      if (overlay.isOpen('station')) {
        suppressStationIntent = true;
        try {
          overlay.send({ type: 'TOGGLE_STATION', open: false });
        } finally {
          suppressStationIntent = false;
        }
      }
    }
    prevWantsStation = wantsStation;
    prevStoreStation = s.openStation;

    const inPlay = s.flow === 'playing' || s.flow === 'paused';
    setHidden(playing, !inPlay);
    toggleClass(el, 'is-paused', s.flow === 'paused');
    const rawScale = Number.isFinite(s.settings.hudScale) ? s.settings.hudScale : s.settings.textScale;
    const clampedScale = Math.max(0.85, Math.min(1.25, Number.isFinite(rawScale) ? rawScale : 1));
    setStyle(el, '--hud-scale', String(clampedScale));
    setStyle(el, '--ui-hud-scale', String(clampedScale));
    const mmOpacity = Math.max(
      0.2,
      Math.min(1, Number.isFinite(s.settings.minimapOpacity) ? s.settings.minimapOpacity : 0.95),
    );
    setStyle(el, '--ui-minimap-opacity', String(mmOpacity));
    setAttr(el, 'data-hud-compact', s.settings.compactHud ? 'true' : 'false');
    setAttr(el, 'data-hud-autofade', s.settings.hudAutoFade !== false ? 'true' : 'false');
    setAttr(el, 'data-hud-context', s.scene === 'hub' ? 'hub' : 'combat');
    const appliedSkin = applyUiSkin(s.settings.uiSkin);
    setAttr(el, 'data-ui-skin', appliedSkin);
    toggleClass(el, 'reduced-motion', s.settings.reducedMotion);
    setAttr(el, 'data-reduced-motion', s.settings.reducedMotion ? 'true' : 'false');
    applyReducedMotionAttr(s.settings.reducedMotion);
    setAttr(el, 'data-screen-motion', isReducedMotion(el) ? 'off' : 'on');
    setAttr(el, 'data-screen-style', s.settings.reduceFlashing ? CALM_SCREEN_MOTION : motionStyle);
    setAttr(el, 'data-decay', s.decay > 0.8 ? 'high' : s.decay >= 0.35 ? 'mid' : 'low');
    syncOverlayAttributes(overlay.state);

    if (inPlay) for (const p of parts) p.update(s);
    else decayFx.update(s);
    slotRegistry.updateAll(s, prevHudState);
    prevHudState = s;

    if (s.flow === 'playing' && conversation.isOpen() && !overlay.isOpen('conversation')) {
      overlay.send({ type: 'TOGGLE_CONVERSATION', open: true, returnFocusEl: activeTriggerEl() });
    } else if (overlay.isOpen('conversation') && !conversation.isOpen()) {
      overlay.send({ type: 'TOGGLE_CONVERSATION', open: false });
    }

    setHidden(fps, !(s.fps > 0));
    if (s.fps > 0) setText(fps, `${Math.round(s.fps)} fps`);

    const settingsOpen = overlay.isOpen('settings');
    controlsHelp.update(s.settings.bindings);
    dead.update(s);
    inventory.update(s);
    skillLoadoutPanel.update(buildSkillLoadoutPanelState(s, overlay.isOpen('skillLoadout')));
    if (overlay.isOpen('station')) stationPanel.update(s);
    else if (stationPanel.isOpen()) stationPanel.dialog.setOpen(false);
    settings.update(s);
    settings.setOpen(settingsOpen);
    worldMap.update(s);
    debugAtlas.update(s);
    collapseOverlay.update(s);
    setAttr(el, 'data-collapse', (s.collapsePhase ?? 'idle') === 'idle' ? 'off' : 'on');
  }

  const debugKeysOn = debugViewAvailable();
  const motionStyle = screenMotionStyle();

  /** `[ATLAS N]` quick switch: transition cleanly from Local Map to World Sector Atlas. */
  function openAtlas(): void {
    overlay.send({ type: 'OPEN', overlay: 'worldMap', returnFocusEl: activeTriggerEl() });
    rerender();
  }

  handleDocClick = (e: Event) => {
    if (e.defaultPrevented || (!overlay.isOpen() && activeOutpostPanel === null)) return;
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

  const unsubscribe = store.subscribe(render);
  render(store.getState());

  return {
    dispose() {
      unsubscribe();
      unsubscribeOverlay();
      overlay.dispose();
      backdrop.dispose();
      ac.abort();
      handleKeyDown = null;
      handleDocClick = null;
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onWindowKeyDown, true);
      }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('click', onDocumentClick, true);
      }
      slotRegistry.dispose();
      settings.dispose();
      barks.dispose?.();
      minimap.dispose?.();
      conversation.dispose?.();
      statusChips.dispose();
      actionDock.dispose();
      skillLoadoutPanel.dispose();
      sectorClearance.dispose();
      bossHud.dispose();
      provingReadout.dispose();
      stashPanel.dispose();
      hubBountyPanel.dispose();
      telemetryWallPanel.dispose();
      calibrationBenchPanel.dispose();
      debugAtlas.dispose();
      for (const b of el.querySelectorAll<HTMLElement>('.dlg-body')) cancelPanelMotion(b);
      el.remove();
    },
    menuAction(action) {
      if (!settings.isCapturingKeybind())
        menuInput(activeOverlayElement(overlay.state) ?? menus.rootElement, action, goBack);
    },
    worldMapOpen: () => overlay.isOpen('worldMap'),
    capturesInput() {
      const s = store.getState();
      const field = typeof document !== 'undefined' ? document.activeElement : null;
      const typing =
        field != null &&
        typeof field === 'object' &&
        (field as { tagName?: string }).tagName === 'INPUT' &&
        (field as HTMLInputElement).type === 'text';
      const inCollapse = (s.collapsePhase ?? 'idle') !== 'idle';
      return (
        activeOutpostPanel !== null || overlay.capturesInput(s.flow, { collapseActive: inCollapse, typing })
      );
    },
    registerWidget(widget) {
      const off = slotRegistry.register(widget);
      const current = store.getState();
      widget.update(current, null);
      return off;
    },
    listWidgets() {
      return slotRegistry.listWidgets();
    },
    registerOptionsTab(tab) {
      return settings.registerTab(tab);
    },
    toggleInventory(open) {
      if (store.getState().flow !== 'playing') return;
      setInventory(open ?? !overlay.isOpen('inventory'));
      rerender();
    },
    toggleSkillLoadout(open) {
      if (store.getState().flow !== 'playing') return;
      setSkillLoadout(open ?? !overlay.isOpen('skillLoadout'));
      rerender();
    },
    toggleStash(open) {
      setOutpostPanel('stash', open);
    },
    toggleBounties(open) {
      setOutpostPanel('bounty', open);
    },
    toggleTelemetryWall(open) {
      setOutpostPanel('telemetry', open);
    },
    toggleCalibrationBench(open) {
      setOutpostPanel('calibration', open);
    },
    updateStash(viewModel) {
      stashPanel.update(viewModel);
    },
    updateBounties(state, dossier, wings, outpost2, hubDepth) {
      hubBountyPanel.update(state, dossier, wings, outpost2, hubDepth);
    },
    updateTelemetryWall(wall, debriefs, outpost2, hubDepth) {
      telemetryWallPanel.update(wall, debriefs, outpost2, hubDepth);
    },
    updateCalibrationBench(viewModel) {
      calibrationBenchPanel.update(viewModel);
    },
    setBountyNotice(text) {
      hubBountyPanel.setNotice(text);
    },
    setOutpostPanelCallbacks(callbacks) {
      currentOutpostCallbacks = callbacks;
    },
    getActiveOutpostPanel() {
      return activeOutpostPanel;
    },
  };
}
