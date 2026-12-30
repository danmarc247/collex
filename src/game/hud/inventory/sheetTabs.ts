/** Tab bar of the sheet, and the tabs and side drawers other modules register. */

import {
  listSheetDrawers,
  listSheetTabs,
  type SheetExtensionDescriptor,
  type SheetExtensionHandle,
} from '../character/sheetRegistry';
import { clear, h, setAttr, toggleClass } from '../dom';
import { spotOf, switchTab } from '../menuMotion';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';

export const PRIMARY_TAB_ID = 'character-gear';

interface MountedExtension {
  readonly descriptor: SheetExtensionDescriptor;
  readonly button?: HTMLButtonElement;
  readonly panel: HTMLElement;
  readonly handle: SheetExtensionHandle | null;
}

interface SheetTabsOptions {
  readonly ui: Ui;
  readonly intents: HudIntents;
  readonly primaryPanel: HTMLElement;
  readonly extDrawerHost: HTMLElement;
  getState(): HudState | null;
  /** Runs after another tab, or the same one again, was shown. */
  onSelect(): void;
}

/** Lets an extension fill its panel; returns its handle when it gives one instead of an element. */
function mountInto(
  panel: HTMLElement,
  desc: SheetExtensionDescriptor,
  intents: HudIntents,
  ui: Ui,
): SheetExtensionHandle | null {
  const raw = desc.mount({ root: panel, intents, ui });
  if (raw && typeof raw === 'object' && 'nodeType' in raw) {
    panel.append(raw as HTMLElement);
  } else if (raw && typeof raw === 'object') {
    return raw as SheetExtensionHandle;
  }
  return null;
}

function disposeExtensions(list: MountedExtension[]): void {
  for (const ext of list) {
    ext.handle?.dispose?.();
    ext.descriptor.dispose?.();
    ext.panel.remove();
    ext.button?.remove();
  }
  list.length = 0;
}

export function createSheetTabs(options: SheetTabsOptions) {
  const { ui, intents, primaryPanel, extDrawerHost } = options;
  let activeTabId = PRIMARY_TAB_ID;
  const tablist = h('div', { class: 'inv-tabs', role: 'tablist', 'aria-label': STR.inventory.heading });
  const extTabPanelsHost = h('div', { class: 'ucs-ext-panels-host' });

  const mountedTabs: MountedExtension[] = [];
  const mountedDrawers: MountedExtension[] = [];

  const primaryTabBtn = ui.button('CHARACTER & GEAR', () => selectTab(PRIMARY_TAB_ID, false), {
    key: `inv:tab:${PRIMARY_TAB_ID}`,
    testid: `sheet-tab-${PRIMARY_TAB_ID}`,
    cls: 'btn-small inv-tab',
    sound: 'tab',
  });
  primaryTabBtn.id = `inv-tabbtn-${PRIMARY_TAB_ID}`;
  setAttr(primaryTabBtn, 'role', 'tab');
  setAttr(primaryTabBtn, 'aria-controls', `inv-tab-${PRIMARY_TAB_ID}`);

  function allTabEntries(): { id: string; button: HTMLButtonElement; panel: HTMLElement }[] {
    const list: { id: string; button: HTMLButtonElement; panel: HTMLElement }[] = [
      { id: PRIMARY_TAB_ID, button: primaryTabBtn, panel: primaryPanel },
    ];
    for (const ext of mountedTabs) {
      if (ext.button) {
        list.push({ id: ext.descriptor.id, button: ext.button, panel: ext.panel });
      }
    }
    return list;
  }

  function handleTabKeydown(tabId: string, e: KeyboardEvent): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const entries = allTabEntries();
    if (entries.length <= 1) return;
    e.preventDefault();
    const idx = entries.findIndex((entry) => entry.id === tabId);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const next = entries[(idx + delta + entries.length) % entries.length];
    if (next) selectTab(next.id, true);
  }

  primaryTabBtn.addEventListener('keydown', (e) => handleTabKeydown(PRIMARY_TAB_ID, e));

  function selectTab(id: string, focus: boolean): void {
    const entries = allTabEntries();
    const target = entries.find((entry) => entry.id === id) ?? entries[0];
    if (!target) return;
    const from =
      target.id === activeTabId ? null : spotOf(entries.find((entry) => entry.id === activeTabId)?.button);
    activeTabId = target.id;
    for (const entry of entries) {
      const isSelected = entry.id === activeTabId;
      setAttr(entry.button, 'aria-selected', String(isSelected));
      entry.button.tabIndex = isSelected ? 0 : -1;
      toggleClass(entry.button, 'is-active', isSelected);
      entry.panel.hidden = !isSelected;
    }
    if (focus) target.button.focus({ preventScroll: true });
    switchTab(from, target.button, target.panel);
    options.onSelect();
  }

  function mountExtensions(): void {
    disposeExtensions(mountedTabs);
    disposeExtensions(mountedDrawers);
    clear(tablist);
    clear(extTabPanelsHost);
    clear(extDrawerHost);

    tablist.append(primaryTabBtn);

    for (const desc of listSheetTabs()) {
      const panel = h('div', {
        class: 'ucs-ext-panel',
        id: `inv-tab-${desc.id}`,
        role: 'tabpanel',
        'aria-labelledby': `inv-tabbtn-${desc.id}`,
        'data-testid': `sheet-ext-tab-panel-${desc.id}`,
        hidden: true,
      });
      const btn = ui.button(desc.label, () => selectTab(desc.id, false), {
        key: `inv:tab:${desc.id}`,
        testid: `sheet-tab-${desc.id}`,
        cls: 'btn-small inv-tab',
        sound: 'tab',
      });
      btn.id = `inv-tabbtn-${desc.id}`;
      setAttr(btn, 'role', 'tab');
      setAttr(btn, 'aria-controls', `inv-tab-${desc.id}`);
      btn.addEventListener('keydown', (e) => handleTabKeydown(desc.id, e));

      const handle = mountInto(panel, desc, intents, ui);

      tablist.append(btn);
      extTabPanelsHost.append(panel);
      mountedTabs.push({ descriptor: desc, button: btn, panel, handle });
    }

    for (const desc of listSheetDrawers()) {
      const panel = h('div', {
        class: 'ucs-ext-drawer',
        'data-testid': `sheet-ext-drawer-${desc.id}`,
      });
      const handle = mountInto(panel, desc, intents, ui);
      extDrawerHost.append(panel);
      mountedDrawers.push({ descriptor: desc, panel, handle });
    }

    selectTab(activeTabId, false);
    const state = options.getState();
    if (state) {
      updateMountedExtensions(state);
    }
  }

  function updateMountedExtensions(s: HudState): void {
    for (const ext of mountedTabs) {
      ext.handle?.update?.(s);
      ext.descriptor.update?.(s);
    }
    for (const ext of mountedDrawers) {
      ext.handle?.update?.(s);
      ext.descriptor.update?.(s);
    }
  }

  return {
    tablist,
    panelsHost: extTabPanelsHost,
    isPrimary: () => activeTabId === PRIMARY_TAB_ID,
    activeTabId: () => activeTabId,
    /** Shows the open tab again. */
    refresh: () => selectTab(activeTabId, false),
    mountExtensions,
    update: updateMountedExtensions,
    dispose(): void {
      disposeExtensions(mountedTabs);
      disposeExtensions(mountedDrawers);
    },
  };
}
