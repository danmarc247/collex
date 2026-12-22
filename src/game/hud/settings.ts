/**
 * Unified tabbed Options dialog:
 * - Display & Skin (quality, UI scale 85%–125%, UI skin selector, compact HUD, reduced motion)
 * - Gameplay (enemy nameplates, damage numbers, minimap opacity, auto-pickup scrip, subtitles)
 * - Audio (mute toggle, master, SFX, ambience, music sliders)
 * - Controls (interactive live keybind table with capture mode, conflict resolution, and Reset Defaults)
 * Plus an extensible Options Tab Registry (`registerOptionsTab` / `listOptionsTabs`).
 */
import {
  ACTION_NAMES,
  type ActionName,
  type Bindings,
  DEFAULT_BINDINGS,
  mergeBindings,
} from '../../engine/input';
import { createDialog, type Dialog } from './dialog';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import { listUiSkins } from './skinRegistry';
import type { HudIntents, HudState, Settings } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

export interface OptionsTabContext {
  readonly ui: Ui;
  readonly intents: HudIntents;
  getState(): HudState | null;
}

export interface OptionsTabHandle {
  update?(state: HudState): void;
  dispose?(): void;
}

export interface OptionsTabDefinition {
  readonly id: string;
  readonly label: string;
  readonly order?: number;
  mount(container: HTMLElement, ctx: OptionsTabContext): OptionsTabHandle | (() => void) | undefined;
}

export interface OptionsDialogController {
  readonly dialog: Dialog;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  update(s: HudState): void;
  selectTab(id: string): boolean;
  getActiveTab(): string;
  isCapturingKeybind(): boolean;
  registerTab(tab: OptionsTabDefinition): () => void;
  listTabs(): readonly { readonly id: string; readonly label: string }[];
  dispose(): void;
}

type CustomTabListener = (action: 'add' | 'remove', tab: OptionsTabDefinition) => void;
const globalCustomTabs = new Map<string, OptionsTabDefinition>();
const globalTabListeners = new Set<CustomTabListener>();

/** Registers a custom Options tab globally across active and future Options dialogs. */
export function registerOptionsTab(tab: OptionsTabDefinition): () => void {
  const id = typeof tab.id === 'string' ? tab.id.trim() : '';
  if (!id) throw new Error('Options tab id must be a non-empty string');
  if (globalCustomTabs.has(id)) {
    throw new Error(`Options tab "${id}" is already registered`);
  }
  const normalized: OptionsTabDefinition = { ...tab, id };
  globalCustomTabs.set(id, normalized);
  for (const listener of [...globalTabListeners]) listener('add', normalized);
  return () => {
    if (globalCustomTabs.get(id) !== normalized) return;
    globalCustomTabs.delete(id);
    for (const listener of [...globalTabListeners]) listener('remove', normalized);
  };
}

/** Lists all currently registered global custom Options tabs. */
export function listOptionsTabs(): readonly OptionsTabDefinition[] {
  return Array.from(globalCustomTabs.values()).sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id),
  );
}

/** Formats a KeyboardEvent.code or MouseN code into a compact readable badge label. */
export function formatBindingCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}

/**
 * Computes updated keybind overrides when assigning `newCode` as the primary key of `targetAction`.
 * Deterministically resolves conflicts by swapping the target's previous primary key into any
 * conflicting action (or stripping the duplicate if the target already had the same key).
 */
export function computeReboundKeybinds(
  currentOverrides: Partial<Record<ActionName, string[]>> | undefined,
  targetAction: ActionName,
  newCode: string,
): Partial<Record<ActionName, string[]>> {
  const merged: Bindings = mergeBindings(currentOverrides);
  const prevTargetCodes = [...merged[targetAction]];
  const prevPrimary = prevTargetCodes[0];

  // Resolve duplicates across other actions deterministically.
  for (const action of ACTION_NAMES) {
    if (action === targetAction) continue;
    const codes = merged[action];
    const dupIdx = codes.indexOf(newCode);
    if (dupIdx >= 0) {
      const nextCodes = codes.filter((c) => c !== newCode);
      if (prevPrimary && prevPrimary !== newCode && !nextCodes.includes(prevPrimary)) {
        nextCodes.splice(dupIdx, 0, prevPrimary);
      }
      merged[action] = nextCodes.length > 0 ? nextCodes : [...DEFAULT_BINDINGS[action]];
    }
  }

  // Assign newCode as primary binding for targetAction, keeping secondary bindings intact.
  const rest = prevTargetCodes.slice(1).filter((c) => c !== newCode);
  merged[targetAction] = [newCode, ...rest];

  // Store only overrides that differ from DEFAULT_BINDINGS (clean persisted payload).
  const overrides: Partial<Record<ActionName, string[]>> = {};
  for (const action of ACTION_NAMES) {
    const def = DEFAULT_BINDINGS[action];
    const cur = merged[action];
    if (cur.length !== def.length || cur.some((c, idx) => c !== def[idx])) {
      overrides[action] = cur;
    }
  }
  return overrides;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Tells the slider track how far to fill (`--fill`, read by hud.css). */
function syncRangeFill(input: HTMLInputElement, value: number, min: number, max: number): void {
  setStyle(input, '--fill', `${Math.round(((value - min) / (max - min)) * 100)}%`);
}

function detachEl(el: HTMLElement): void {
  if (typeof el.remove === 'function') {
    el.remove();
    return;
  }
  el.parentNode?.removeChild(el);
}

interface MountedTab {
  readonly id: string;
  readonly label: string;
  readonly order: number;
  readonly button: HTMLButtonElement;
  readonly panel: HTMLElement;
  update?(state: HudState): void;
  dispose?(): void;
}

export function createSettings(ui: Ui, intents: HudIntents, onClose: () => void): OptionsDialogController {
  const dialog = createDialog({
    title: STR.settings.heading,
    testid: 'settings-panel',
    cls: 'dlg-settings',
    labelId: 'dlg-settings',
  });

  const tablist = h('div', {
    class: 'opt-tablist',
    role: 'tablist',
    'aria-label': 'Options categories',
    'data-testid': 'options-tablist',
  });
  const panelsHost = h('div', { class: 'opt-panels' });

  const inputs: Record<string, HTMLInputElement | HTMLSelectElement> = {};
  const outputs: Record<string, HTMLElement> = {};
  const tabs: MountedTab[] = [];
  const customTabCleanups = new Map<string, () => void>();
  let activeTabId = 'display';
  let lastState: HudState | null = null;
  let lastSkinSignature = '';
  let disposed = false;

  // Keybind capture state
  let capturingAction: ActionName | null = null;
  const bindButtons = new Map<ActionName, HTMLButtonElement>();
  const bindBadges = new Map<ActionName, HTMLElement>();

  const cancelCapture = (): void => {
    if (!capturingAction) return;
    const prev = capturingAction;
    capturingAction = null;
    const btn = bindButtons.get(prev);
    if (btn) {
      setAttr(btn, 'data-capturing', null);
      if (lastState) {
        const merged = mergeBindings(lastState.settings.keybinds);
        setText(btn, formatBindingCode(merged[prev][0] ?? ''));
      }
    }
  };

  const onCaptureKeyDown = (e: KeyboardEvent): void => {
    if (!capturingAction) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation?.();
    const action = capturingAction;
    if (e.key === 'Escape' || e.code === 'Escape') {
      cancelCapture();
      ui.sound('close');
      return;
    }
    const code = e.code || e.key;
    if (!code) return;
    const nextOverrides = computeReboundKeybinds(lastState?.settings.keybinds, action, code);
    cancelCapture();
    ui.sound('equip');
    intents.settings({ keybinds: nextOverrides });
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onCaptureKeyDown, true);
  }

  const makeRange = (
    key: 'master' | 'effects' | 'ambience' | 'music' | 'hudScale' | 'minimapOpacity',
    label: string,
    min: number,
    max: number,
    step: number,
  ) => {
    const id = `set-${key}`;
    const out = h('output', { for: id, class: 'set-val' });
    const input = h('input', { type: 'range', id, min, max, step, 'data-testid': id });
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (key === 'hudScale') {
        const clamped = clamp(value, 0.85, 1.25);
        intents.settings({ hudScale: clamped, textScale: clamped });
      } else {
        intents.settings({ [key]: value } as Partial<Settings>);
      }
    });
    input.addEventListener('change', () => ui.sound('tab'));
    inputs[key] = input;
    outputs[key] = out;
    return h('div', { class: 'set-row' }, h('label', { for: id, text: label }), input, out);
  };

  const makeCheck = (
    key:
      | 'reducedMotion'
      | 'reduceFlashing'
      | 'subtitles'
      | 'combatText'
      | 'enemyNameplates'
      | 'compactHud'
      | 'hudAutoFade'
      | 'autoPickupScrip'
      | 'muted',
    label: string,
  ) => {
    const id = `set-${key}`;
    const input = h('input', { type: 'checkbox', id, 'data-testid': id });
    input.addEventListener('change', () => {
      ui.sound('click');
      intents.settings({ [key]: input.checked } as Partial<Settings>);
    });
    inputs[key] = input;
    return h('div', { class: 'set-row set-row-check' }, input, h('label', { for: id, text: label }));
  };

  const makeSelect = (
    key: 'quality' | 'uiSkin',
    label: string,
    options: readonly (readonly [string, string])[],
  ) => {
    const id = `set-${key}`;
    const sel = h('select', { id, 'data-testid': id });
    for (const [v, t] of options) sel.append(h('option', { value: v, text: t }));
    sel.addEventListener('change', () => {
      ui.sound('tab');
      if (key === 'quality') {
        intents.settings({ quality: sel.value as Settings['quality'] });
      } else {
        intents.settings({ uiSkin: sel.value });
      }
    });
    inputs[key] = sel;
    return h('div', { class: 'set-row' }, h('label', { for: id, text: label }), sel);
  };

  const syncSkinOptions = (): void => {
    const skins = listUiSkins();
    const sig = skins.map((s) => `${s.id}:${s.label}`).join('|');
    if (sig === lastSkinSignature) return;
    lastSkinSignature = sig;
    const sel = inputs.uiSkin as HTMLSelectElement | undefined;
    if (!sel) return;
    const prevVal = sel.value;
    sel.replaceChildren(...skins.map((s) => h('option', { value: s.id, text: s.label })));
    if (prevVal) sel.value = prevVal;
  };

  const syncTabVisibility = (): void => {
    for (const t of tabs) {
      const active = t.id === activeTabId;
      setAttr(t.button, 'aria-selected', active ? 'true' : 'false');
      setAttr(t.button, 'tabindex', active ? '0' : '-1');
      t.button.classList.toggle('is-active', active);
      setHidden(t.panel, !active);
    }
  };

  const selectTab = (id: string): boolean => {
    if (!tabs.some((t) => t.id === id)) return false;
    if (activeTabId !== id) {
      cancelCapture();
      activeTabId = id;
      syncTabVisibility();
    }
    return true;
  };

  const mountTabInternal = (
    id: string,
    label: string,
    order: number,
    panelContent: HTMLElement | null,
    customDef?: OptionsTabDefinition,
  ): MountedTab => {
    const tabBtn = h('button', {
      type: 'button',
      class: 'opt-tab',
      role: 'tab',
      id: `opt-tab-${id}`,
      'aria-controls': `opt-panel-${id}`,
      'aria-selected': 'false',
      tabindex: -1,
      'data-testid': `options-tab-${id}`,
      text: label,
    });
    const panel = h('div', {
      class: 'opt-panel',
      role: 'tabpanel',
      id: `opt-panel-${id}`,
      'aria-labelledby': `opt-tab-${id}`,
      'data-testid': `options-panel-${id}`,
      hidden: true,
    });
    if (panelContent) panel.append(panelContent);

    tabBtn.addEventListener('click', () => {
      ui.sound('tab');
      selectTab(id);
    });

    let handle: OptionsTabHandle | undefined;
    if (customDef) {
      const mounted = customDef.mount(panel, {
        ui,
        intents,
        getState: () => lastState,
      });
      if (typeof mounted === 'function') {
        handle = { dispose: mounted };
      } else if (mounted) {
        handle = mounted;
      }
    }

    const entry: MountedTab = {
      id,
      label,
      order,
      button: tabBtn,
      panel,
      update: handle?.update,
      dispose: handle?.dispose,
    };

    let insertIdx = tabs.length;
    for (let i = 0; i < tabs.length; i++) {
      const existing = tabs[i];
      if (existing && (order < existing.order || (order === existing.order && id < existing.id))) {
        insertIdx = i;
        break;
      }
    }
    tabs.splice(insertIdx, 0, entry);

    const nextTab = tabs[insertIdx + 1];
    if (nextTab && typeof tablist.insertBefore === 'function') {
      tablist.insertBefore(tabBtn, nextTab.button);
      panelsHost.insertBefore(panel, nextTab.panel);
    } else {
      tablist.append(tabBtn);
      panelsHost.append(panel);
    }

    syncTabVisibility();
    if (lastState && entry.update) entry.update(lastState);
    return entry;
  };

  // Keyboard navigation on the tablist (ArrowLeft / ArrowRight / Home / End)
  tablist.addEventListener('keydown', (e) => {
    if (capturingAction) return;
    if (tabs.length === 0) return;
    const currentIdx = tabs.findIndex((t) => t.id === activeTabId);
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx >= 0) {
      const target = tabs[nextIdx];
      if (target) {
        e.preventDefault();
        ui.sound('tab');
        selectTab(target.id);
        if (typeof target.button.focus === 'function') target.button.focus({ preventScroll: true });
      }
    }
  });

  // 1. Display & Skin tab
  const displayGroup = h(
    'div',
    { class: 'opt-group' },
    makeSelect('quality', STR.settings.quality, STR.settings.qualities),
    makeRange('hudScale', STR.settings.hudScale, 0.85, 1.25, 0.05),
    makeSelect(
      'uiSkin',
      STR.settings.uiSkin,
      listUiSkins().map((s) => [s.id, s.label] as const),
    ),
    makeCheck('compactHud', STR.settings.compactHud),
    makeCheck('hudAutoFade', STR.settings.hudAutoFade),
    makeCheck('reducedMotion', STR.settings.reducedMotion),
    makeCheck('reduceFlashing', STR.settings.reduceFlashing),
  );
  mountTabInternal('display', STR.settings.tabs.display, 10, displayGroup);

  // 2. Gameplay tab
  const gameplayGroup = h(
    'div',
    { class: 'opt-group' },
    makeCheck('enemyNameplates', STR.settings.enemyNameplates),
    makeCheck('combatText', STR.settings.combatText),
    makeRange('minimapOpacity', STR.settings.minimapOpacity, 0.2, 1, 0.05),
    makeCheck('autoPickupScrip', STR.settings.autoPickupScrip),
    makeCheck('subtitles', STR.settings.subtitles),
  );
  mountTabInternal('gameplay', STR.settings.tabs.gameplay, 20, gameplayGroup);

  // 3. Audio tab
  const audioGroup = h(
    'div',
    { class: 'opt-group' },
    makeCheck('muted', STR.settings.muted),
    makeRange('master', STR.settings.master, 0, 1, 0.05),
    makeRange('effects', STR.settings.effects, 0, 1, 0.05),
    makeRange('ambience', STR.settings.ambience, 0, 1, 0.05),
    makeRange('music', 'Music volume', 0, 1, 0.05),
  );
  mountTabInternal('audio', STR.settings.tabs.audio, 30, audioGroup);

  // 4. Controls tab
  const controlsList = h('div', { class: 'opt-controls-list', 'data-testid': 'controls-bind-list' });
  for (const action of ACTION_NAMES) {
    const actionLabel = STR.settings.actionLabels[action];
    const secondary = h('span', { class: 'opt-bind-alt mono muted' });
    const bindBtn = h('button', {
      type: 'button',
      class: 'btn opt-bind-btn mono',
      'data-testid': `bind-${action}`,
      'aria-label': `Rebind ${actionLabel}`,
      text: formatBindingCode(DEFAULT_BINDINGS[action][0] ?? ''),
    });
    bindBtn.addEventListener('click', () => {
      if (capturingAction === action) {
        cancelCapture();
        return;
      }
      cancelCapture();
      capturingAction = action;
      setAttr(bindBtn, 'data-capturing', 'true');
      setText(bindBtn, STR.settings.pressAnyKey);
      ui.sound('click');
    });
    bindButtons.set(action, bindBtn);
    bindBadges.set(action, secondary);
    controlsList.append(
      h(
        'div',
        { class: 'opt-bind-row' },
        h('span', { class: 'opt-bind-label', text: actionLabel }),
        secondary,
        bindBtn,
      ),
    );
  }
  const resetBtn = ui.button(
    STR.settings.resetDefaults,
    () => {
      cancelCapture();
      intents.settings({ keybinds: undefined });
    },
    { key: 'set:reset-binds', testid: 'controls-reset-defaults', cls: 'opt-reset-btn', sound: 'click' },
  );
  const controlsGroup = h(
    'div',
    { class: 'opt-group' },
    controlsList,
    h('div', { class: 'opt-controls-foot' }, resetBtn),
  );
  mountTabInternal('controls', STR.settings.tabs.controls, 40, controlsGroup);

  const registerLocalTab = (tab: OptionsTabDefinition): (() => void) => {
    if (tabs.some((t) => t.id === tab.id)) {
      throw new Error(`Options tab "${tab.id}" is already registered`);
    }
    const mounted = mountTabInternal(tab.id, tab.label, tab.order ?? 100, null, tab);
    const cleanup = () => {
      const idx = tabs.indexOf(mounted);
      if (idx < 0) return;
      tabs.splice(idx, 1);
      customTabCleanups.delete(tab.id);
      try {
        mounted.dispose?.();
      } finally {
        detachEl(mounted.button);
        detachEl(mounted.panel);
        if (activeTabId === mounted.id) {
          activeTabId = tabs[0]?.id ?? 'display';
        }
        syncTabVisibility();
      }
    };
    customTabCleanups.set(tab.id, cleanup);
    return cleanup;
  };

  // Mount any globally registered custom tabs and listen for future registrations.
  for (const tab of listOptionsTabs()) {
    if (!tabs.some((t) => t.id === tab.id)) {
      registerLocalTab(tab);
    }
  }
  const onGlobalTabChange: CustomTabListener = (action, tab) => {
    if (disposed) return;
    if (action === 'add' && !tabs.some((t) => t.id === tab.id)) {
      registerLocalTab(tab);
    } else if (action === 'remove') {
      customTabCleanups.get(tab.id)?.();
    }
  };
  globalTabListeners.add(onGlobalTabChange);

  dialog.body.append(
    tablist,
    panelsHost,
    h(
      'div',
      { class: 'menu-buttons' },
      ui.button(
        STR.settings.close,
        () => {
          cancelCapture();
          onClose();
        },
        { key: 'set:back', testid: 'settings-close', sound: 'close' },
      ),
    ),
  );

  syncTabVisibility();

  return {
    dialog,
    setOpen(o: boolean) {
      if (!o) cancelCapture();
      else syncSkinOptions();
      dialog.setOpen(o);
    },
    isOpen: () => dialog.isOpen(),
    selectTab,
    getActiveTab: () => activeTabId,
    isCapturingKeybind: () => capturingAction !== null,
    registerTab: registerLocalTab,
    listTabs: () => tabs.map((t) => ({ id: t.id, label: t.label })),
    update(s: HudState) {
      lastState = s;
      const v = s.settings;
      syncSkinOptions();

      for (const k of ['master', 'effects', 'ambience', 'music'] as const) {
        const i = inputs[k] as HTMLInputElement;
        const val = Number.isFinite(v[k]) ? v[k] : 0;
        if (document.activeElement !== i || i.value === '') i.value = String(val);
        syncRangeFill(i, val, 0, 1);
        setText(outputs[k] as HTMLElement, `${Math.round(val * 100)}%`);
      }

      const scaleInput = inputs.hudScale as HTMLInputElement;
      const scaleVal = clamp(Number.isFinite(v.hudScale) ? v.hudScale : v.textScale, 0.85, 1.25);
      if (document.activeElement !== scaleInput || scaleInput.value === '') {
        scaleInput.value = String(scaleVal);
      }
      syncRangeFill(scaleInput, scaleVal, 0.85, 1.25);
      setText(outputs.hudScale as HTMLElement, `${Math.round(scaleVal * 100)}%`);

      const mmInput = inputs.minimapOpacity as HTMLInputElement;
      const mmVal = clamp(Number.isFinite(v.minimapOpacity) ? v.minimapOpacity : 0.95, 0.2, 1);
      if (document.activeElement !== mmInput || mmInput.value === '') {
        mmInput.value = String(mmVal);
      }
      syncRangeFill(mmInput, mmVal, 0.2, 1);
      setText(outputs.minimapOpacity as HTMLElement, `${Math.round(mmVal * 100)}%`);

      (inputs.reducedMotion as HTMLInputElement).checked = v.reducedMotion;
      (inputs.reduceFlashing as HTMLInputElement).checked = v.reduceFlashing;
      (inputs.subtitles as HTMLInputElement).checked = v.subtitles;
      (inputs.combatText as HTMLInputElement).checked = v.combatText;
      (inputs.enemyNameplates as HTMLInputElement).checked = v.enemyNameplates;
      (inputs.compactHud as HTMLInputElement).checked = Boolean(v.compactHud);
      (inputs.hudAutoFade as HTMLInputElement).checked = v.hudAutoFade !== false;
      (inputs.autoPickupScrip as HTMLInputElement).checked = v.autoPickupScrip !== false;
      (inputs.muted as HTMLInputElement).checked = Boolean(v.muted);

      const q = inputs.quality as HTMLSelectElement;
      if (q.value !== v.quality) q.value = v.quality;
      const skinSel = inputs.uiSkin as HTMLSelectElement;
      if (skinSel.value !== v.uiSkin) skinSel.value = v.uiSkin;

      // Sync Controls tab bindings
      const merged = mergeBindings(v.keybinds);
      for (const action of ACTION_NAMES) {
        const codes = merged[action];
        const btn = bindButtons.get(action);
        const alt = bindBadges.get(action);
        if (btn && capturingAction !== action) {
          setText(btn, formatBindingCode(codes[0] ?? ''));
        }
        if (alt) {
          const extras = codes.slice(1).map(formatBindingCode).join(' / ');
          setText(alt, extras);
        }
      }

      // Update any mounted custom tabs
      for (const tab of tabs) {
        tab.update?.(s);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelCapture();
      globalTabListeners.delete(onGlobalTabChange);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onCaptureKeyDown, true);
      }
      for (const cleanup of [...customTabCleanups.values()]) {
        cleanup();
      }
      dialog.dispose();
    },
  };
}
