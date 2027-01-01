/** Display, gameplay, audio, controls and registered extensions share one Options dialog. */

import { listUiSkins, resolveSkinId } from '../contracts/skinRegistry';
import { createControls } from './controlsScreen';
import { createDialog } from './dialog';
import { h, setAttr, setHidden } from './dom';
import { spotOf, switchTab, tintChanges } from './menuMotion';
import {
  type CustomTabListener,
  globalTabListeners,
  listOptionsTabs,
  type OptionsDialogController,
  type OptionsTabDefinition,
  type OptionsTabHandle,
} from './optionsTabs';
import { createQualityReload } from './qualityReload';
import { clamp, syncSettingsFields } from './settingsFields';
import type { HudIntents, HudState, Settings } from './state';
import { STR } from './strings';
import { tabIndexFor } from './tabKeys';
import type { Ui } from './ui';
import { interfaceScales } from './viewportScale';

export {
  computeReboundKeybinds,
  formatBindingCode,
  listOptionsTabs,
  type OptionsDialogController,
  type OptionsTabContext,
  type OptionsTabDefinition,
  type OptionsTabHandle,
  registerOptionsTab,
} from './optionsTabs';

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

type SettingOf<T> = { [K in keyof Settings]-?: Settings[K] extends T ? K : never }[keyof Settings];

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
  tintChanges(panelsHost, '.set-row');

  const inputs: Record<string, HTMLInputElement | HTMLSelectElement> = {};
  const outputs: Record<string, HTMLElement> = {};
  const tabs: MountedTab[] = [];
  const customTabCleanups = new Map<string, () => void>();
  let activeTabId = 'display';
  let lastState: HudState | null = null;
  // A controller can replace settings on the same HudState object between updates.
  let syncedSettings: Settings | undefined;
  let lastSkins = listUiSkins();
  let disposed = false;

  const controls = createControls(intents);
  const cancelCapture = controls.cancel;

  const makeRange = (key: SettingOf<number>, label: string, min: number, max: number, step: number) => {
    const id = `set-${key}`;
    const out = h('output', { for: id, class: 'set-val' });
    const input = h('input', { type: 'range', id, min, max, step, 'data-testid': id });
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (key === 'hudScale') {
        const clamped = clamp(value, 0.85, 1.3);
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

  const makeCheck = (key: SettingOf<boolean>, label: string) => {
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
    key: 'uiScale' | 'quality' | 'uiSkin' | 'hubNameplates' | 'paintDecay' | 'screenBreak',
    label: string,
    options: readonly (readonly [string, string])[],
  ) => {
    const id = `set-${key}`;
    const sel = h('select', { id, 'data-testid': id });
    for (const [v, t] of options) sel.append(h('option', { value: v, text: t }));
    sel.addEventListener('change', () => {
      ui.sound('tab');
      const value = key === 'uiScale' && sel.value !== 'auto' ? Number(sel.value) : sel.value;
      intents.settings({ [key]: value });
    });
    inputs[key] = sel;
    return h('div', { class: 'set-row' }, h('label', { for: id, text: label }), sel);
  };

  const syncSkinOptions = (): void => {
    const skins = listUiSkins();
    if (skins === lastSkins) return;
    lastSkins = skins;
    const sel = inputs.uiSkin as HTMLSelectElement;
    sel.replaceChildren(...skins.map((s) => h('option', { value: s.id, text: s.label })));
    sel.value = resolveSkinId(lastState?.settings.uiSkin);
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
    const next = tabs.find((t) => t.id === id);
    if (!next) return false;
    if (activeTabId !== id) {
      const from = spotOf(tabs.find((t) => t.id === activeTabId)?.button);
      cancelCapture();
      activeTabId = id;
      controls.show(dialog.isOpen() && id === 'controls');
      syncTabVisibility();
      switchTab(from, next.button, next.panel);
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
    if (controls.busy()) return;
    if (tabs.length === 0) return;
    const currentIdx = tabs.findIndex((t) => t.id === activeTabId);
    const target = tabs[tabIndexFor(e.key, currentIdx, tabs.length)];
    if (!target) return;
    e.preventDefault();
    ui.sound('tab');
    selectTab(target.id);
    if (typeof target.button.focus === 'function') target.button.focus({ preventScroll: true });
  });

  // 1. Display & Skin tab
  const qualityReload = createQualityReload(ui);
  const displayGroup = h(
    'div',
    { class: 'opt-group' },
    makeSelect('quality', STR.settings.quality, STR.settings.qualities),
    qualityReload.el,
    makeSelect('uiScale', STR.settings.uiScale, interfaceScales),
    makeRange('hudScale', STR.settings.hudScale, 0.85, 1.3, 0.05),
    makeSelect(
      'uiSkin',
      STR.settings.uiSkin,
      listUiSkins().map((s) => [s.id, s.label] as const),
    ),
    makeCheck('compactHud', STR.settings.compactHud),
    makeCheck('hudAutoFade', STR.settings.hudAutoFade),
    makeCheck('reducedMotion', STR.settings.reducedMotion),
    makeRange('shakeScale', 'Camera shake', 0, 1, 0.05),
    makeRange('flashScale', 'Screen flash', 0, 1, 0.05),
    makeCheck('reduceFlashing', STR.settings.reduceFlashing),
  );
  mountTabInternal('display', STR.settings.tabs.display, 10, displayGroup);

  const gameplayGroup = h(
    'div',
    { class: 'opt-group' },
    makeSelect('screenBreak', STR.settings.screenBreak, STR.settings.breakModes),
    makeSelect('paintDecay', STR.settings.paintDecay, STR.settings.paintModes),
    makeSelect('hubNameplates', STR.settings.hubNameplates, STR.settings.hubModes),
    makeCheck('enemyNameplates', STR.settings.enemyNameplates),
    makeCheck('combatText', STR.settings.combatText),
    makeRange('minimapOpacity', STR.settings.minimapOpacity, 0.2, 1, 0.05),
    makeCheck('autoPickupScrip', STR.settings.autoPickupScrip),
    makeCheck('subtitles', STR.settings.subtitles),
    makeRange('gameSpeed', STR.settings.gameSpeed, 0.5, 1, 0.05),
    makeCheck('pausePanels', STR.settings.pausePanels),
    makeCheck('attackToggle', STR.settings.attackToggle),
    makeCheck('aimAssist', STR.settings.aimAssist),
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

  mountTabInternal('controls', STR.settings.tabs.controls, 40, controls.el);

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

  const syncControls = (v: Settings) => {
    syncedSettings = v;
    syncSettingsFields(v, inputs, outputs);
    controls.update(v);
    qualityReload.update(v.quality);
  };
  syncTabVisibility();

  return {
    dialog,
    setOpen(o: boolean) {
      if (o === dialog.isOpen()) return;
      if (!o) cancelCapture();
      else {
        syncSkinOptions();
        if (lastState) syncControls(lastState.settings);
      }
      dialog.setOpen(o);
      controls.show(o && activeTabId === 'controls');
    },
    isOpen: () => dialog.isOpen(),
    selectTab,
    getActiveTab: () => activeTabId,
    isCapturingKeybind: controls.busy,
    registerTab: registerLocalTab,
    listTabs: () => tabs.map((t) => ({ id: t.id, label: t.label })),
    update(s: HudState) {
      lastState = s;
      syncSkinOptions();
      if (syncedSettings !== s.settings) syncControls(s.settings);
      for (const tab of tabs) tab.update?.(s);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelCapture();
      globalTabListeners.delete(onGlobalTabChange);
      controls.show(false);
      for (const cleanup of [...customTabCleanups.values()]) cleanup();
      dialog.dispose();
    },
  };
}
