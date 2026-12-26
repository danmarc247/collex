/**
 * Lazy-loaded proxies for non-frame-1 HUD modals so their code and CSS stay out of the boot bundle.
 *
 * Each proxy mounts a hidden placeholder container synchronously to preserve DOM order, loads its
 * implementation via dynamic `import()` on first open or idle warm, replays the latest state once
 * resolved, and guards against disposal before or during an in-flight load. A failed load is tried again
 * when the panel opens the next time, not on every update.
 */

import type { mergeBindings } from '../../engine/input';
import type { Hud, OutpostPanelCallbacks } from './contracts';
import type { Dialog } from './dialog';
import { h, setHidden } from './dom';
import type { OutpostPanelKind } from './overlayMachine';
import type {
  SkillLoadoutPanel,
  SkillLoadoutPanelOptions,
  SkillLoadoutPanelState,
} from './skillLoadoutPanel';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';
import type { createWorldMap } from './worldMap';

type Keybinds = Parameters<typeof mergeBindings>[0];
type WorldMapInstance = ReturnType<typeof createWorldMap>;
type OutpostPanelsInstance = ReturnType<typeof import('./outpostPanels').createOutpostPanels>;
type StationPanelInstance = ReturnType<typeof import('./stations/index').createStationPanel>;
type ControlsHelpInstance = ReturnType<typeof import('./controlsHelp').createControlsHelp>;

export interface LazyWarmable {
  warm(): Promise<void>;
}

const OUTPOST_KINDS: readonly OutpostPanelKind[] = ['stash', 'bounty', 'telemetry', 'calibration'];

function createPlaceholder(slotName: string): HTMLElement {
  return h('div', { hidden: true, 'data-lazy-panel': slotName });
}
function setPlaceholderOpen(el: HTMLElement, open: boolean): void {
  setHidden(el, !open);
  if (el.style) el.style.display = open ? 'contents' : '';
}
function createPlaceholderDialog(
  el: HTMLElement,
  opts: Pick<Dialog, 'isOpen' | 'setOpen' | 'setOnBackdropDismiss' | 'dispose'>,
): Dialog {
  return { el, body: el, header: el, titleEl: el, ...opts };
}

function createDeferredLoad<T>(
  label: string,
  loader: () => Promise<T>,
  onLoaded: (mod: T) => void,
  isDisposed: () => boolean,
): () => Promise<void> {
  let done = false;
  let pending: Promise<void> | null = null;
  return () => {
    if (isDisposed() || done) return Promise.resolve();
    if (pending) return pending;
    pending = loader()
      .then((mod) => {
        if (isDisposed()) return;
        done = true;
        onLoaded(mod);
      })
      .catch((err) => {
        pending = null;
        if (!isDisposed()) console.error(`Failed to load ${label} panel`, err);
      });
    return pending;
  };
}

export interface LazyWorldMap extends WorldMapInstance, LazyWarmable {}

export function createLazyWorldMap(
  intents: HudIntents,
  loader: () => Promise<Pick<typeof import('./worldMap'), 'createWorldMap'>> = () => import('./worldMap'),
): LazyWorldMap {
  const placeholder = createPlaceholder('world-map');
  let real: WorldMapInstance | null = null;
  let open = false;
  let disposed = false;
  let lastState: HudState | null = null;
  let onBackdropDismiss: (() => void) | null | undefined;
  const load = createDeferredLoad(
    'worldMap',
    loader,
    ({ createWorldMap }) => {
      real = createWorldMap(intents);
      if (onBackdropDismiss !== undefined) real.dialog.setOnBackdropDismiss(onBackdropDismiss);
      placeholder.replaceChildren(real.dialog.el);
      if (lastState) real.update(lastState);
      real.setOpen(open);
      setPlaceholderOpen(placeholder, open);
    },
    () => disposed,
  );
  function setOpen(next: boolean): void {
    if (disposed) return;
    open = next;
    setPlaceholderOpen(placeholder, next);
    if (real) real.setOpen(next);
    else if (next) void load();
  }
  const isOpen = () => (real ? real.isOpen() : open);
  const dialog = createPlaceholderDialog(placeholder, {
    isOpen: () => (real ? real.dialog.isOpen() : open),
    setOpen,
    setOnBackdropDismiss(fn) {
      onBackdropDismiss = fn;
      real?.dialog.setOnBackdropDismiss(fn);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      real?.dialog.dispose();
      real = null;
      placeholder.remove();
    },
  });
  return {
    dialog,
    isOpen,
    setOpen,
    toggle: () => setOpen(!isOpen()),
    update(s: HudState) {
      if (disposed) return;
      lastState = s;
      real?.update(s);
    },
    warm: load,
  };
}

export interface LazyStationPanel extends LazyWarmable {
  readonly dialog: Dialog;
  update(s: HudState): void;
  isOpen(): boolean;
}

export function createLazyStationPanel(
  ui: Ui,
  intents: HudIntents,
  loader: () => Promise<Pick<typeof import('./stations/index'), 'createStationPanel'>> = () =>
    import('./stations/index'),
): LazyStationPanel {
  const placeholder = createPlaceholder('station-panel');
  let real: StationPanelInstance | null = null;
  let open = false;
  let disposed = false;
  let lastState: HudState | null = null;
  let onBackdropDismiss: (() => void) | null | undefined;
  const load = createDeferredLoad(
    'station',
    loader,
    ({ createStationPanel }) => {
      real = createStationPanel(ui, intents);
      if (onBackdropDismiss !== undefined) real.dialog.setOnBackdropDismiss(onBackdropDismiss);
      placeholder.replaceChildren(real.dialog.el);
      if (lastState && open) real.update(lastState);
      else real.dialog.setOpen(open);
      setPlaceholderOpen(placeholder, open);
    },
    () => disposed,
  );
  const dialog = createPlaceholderDialog(placeholder, {
    isOpen: () => (real ? real.dialog.isOpen() : open),
    setOpen(next: boolean) {
      if (disposed) return;
      open = next;
      setPlaceholderOpen(placeholder, next);
      if (real) real.dialog.setOpen(next);
      else if (next) void load();
    },
    setOnBackdropDismiss(fn) {
      onBackdropDismiss = fn;
      real?.dialog.setOnBackdropDismiss(fn);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      real?.dialog.dispose();
      real = null;
      placeholder.remove();
    },
  });
  return {
    dialog,
    isOpen: () => (real ? real.isOpen() : open),
    update(s: HudState) {
      if (disposed) return;
      lastState = s;
      const wantsOpen = s.openStation !== null && s.openStation !== 'exit';
      const opening = wantsOpen && !open;
      open = wantsOpen;
      setPlaceholderOpen(placeholder, wantsOpen);
      if (real) real.update(s);
      else if (opening) void load();
    },
    warm: load,
  };
}

export interface LazySkillLoadoutPanel extends SkillLoadoutPanel, LazyWarmable {}

export function createLazySkillLoadoutPanel(
  options: SkillLoadoutPanelOptions,
  loader: () => Promise<Pick<typeof import('./skillLoadoutPanel'), 'createSkillLoadoutPanel'>> = () =>
    import('./skillLoadoutPanel'),
): LazySkillLoadoutPanel {
  const placeholder = createPlaceholder('skill-loadout');
  let real: SkillLoadoutPanel | null = null;
  let open = false;
  let disposed = false;
  let lastState: SkillLoadoutPanelState | HudState | null = null;
  let lastOpenOverride: boolean | undefined;
  const load = createDeferredLoad(
    'skillLoadout',
    loader,
    ({ createSkillLoadoutPanel }) => {
      real = createSkillLoadoutPanel(options);
      placeholder.replaceChildren(real.el);
      if (lastState) real.update(lastState, lastOpenOverride);
      setPlaceholderOpen(placeholder, open);
    },
    () => disposed,
  );
  return {
    el: placeholder,
    get dialogEl() {
      return real ? real.dialogEl : placeholder;
    },
    update(state: SkillLoadoutPanelState | HudState, openOverride?: boolean) {
      if (disposed) return;
      lastState = state;
      lastOpenOverride = openOverride;
      const nextOpen = openOverride ?? ('open' in state ? state.open : false);
      const opening = nextOpen && !open;
      open = nextOpen;
      setPlaceholderOpen(placeholder, nextOpen);
      if (real) real.update(state, openOverride);
      else if (opening) void load();
    },
    isOpen: () => (real ? real.isOpen() : open),
    getSelectedSlot: () => (real ? real.getSelectedSlot() : 0),
    getSelectedSkillId: () => (real ? real.getSelectedSkillId() : null),
    dispose() {
      if (disposed) return;
      disposed = true;
      real?.dispose();
      real = null;
      placeholder.remove();
    },
    warm: load,
  };
}

type OutpostSlot<U> = { readonly el: HTMLElement; setVisible(v: boolean): void; update: U };

export interface LazyOutpostPanels extends LazyWarmable {
  readonly stashPanel: OutpostSlot<Hud['updateStash']>;
  readonly hubBountyPanel: OutpostSlot<Hud['updateBounties']> & { setNotice: Hud['setBountyNotice'] };
  readonly telemetryWallPanel: OutpostSlot<Hud['updateTelemetryWall']>;
  readonly calibrationBenchPanel: OutpostSlot<Hud['updateCalibrationBench']>;
  outpostPanelByKind(kind: OutpostPanelKind): { readonly el: HTMLElement; setVisible(v: boolean): void };
  hideOutpostPanel(kind: OutpostPanelKind, emitUserClose: boolean): void;
  setCallbacks(callbacks: OutpostPanelCallbacks): void;
  dispose(): void;
}

export function createLazyOutpostPanels(
  el: HTMLElement,
  intents: HudIntents,
  closeOutpostFromWidget: (kind: OutpostPanelKind) => void,
  outpostCallbacks?: OutpostPanelCallbacks,
  loader: () => Promise<Pick<typeof import('./outpostPanels'), 'createOutpostPanels'>> = () =>
    import('./outpostPanels'),
): LazyOutpostPanels {
  const placeholders: Record<OutpostPanelKind, HTMLElement> = {
    stash: createPlaceholder('outpost-stash'),
    bounty: createPlaceholder('outpost-bounty'),
    telemetry: createPlaceholder('outpost-telemetry'),
    calibration: createPlaceholder('outpost-calibration'),
  };
  const visible: Record<OutpostPanelKind, boolean> = {
    stash: false,
    bounty: false,
    telemetry: false,
    calibration: false,
  };
  let currentCallbacks: OutpostPanelCallbacks = outpostCallbacks ?? {};
  let real: OutpostPanelsInstance | null = null;
  let disposed = false;
  let lastStash: Parameters<Hud['updateStash']> | null = null;
  let lastBounties: Parameters<Hud['updateBounties']> | null = null;
  let lastBountyNotice: { set: boolean; value: string | null } = { set: false, value: null };
  let lastTelemetry: Parameters<Hud['updateTelemetryWall']> | null = null;
  let lastCalibration: Parameters<Hud['updateCalibrationBench']> | null = null;
  const load = createDeferredLoad(
    'outpost',
    loader,
    ({ createOutpostPanels }) => {
      real = createOutpostPanels(el, intents, closeOutpostFromWidget, currentCallbacks);
      placeholders.stash.replaceChildren(real.stashPanel.el);
      placeholders.bounty.replaceChildren(real.hubBountyPanel.el);
      placeholders.telemetry.replaceChildren(real.telemetryWallPanel.el);
      placeholders.calibration.replaceChildren(real.calibrationBenchPanel.el);
      if (lastStash) real.stashPanel.update(...lastStash);
      if (lastBounties) real.hubBountyPanel.update(...lastBounties);
      if (lastBountyNotice.set) real.hubBountyPanel.setNotice(lastBountyNotice.value);
      if (lastTelemetry) real.telemetryWallPanel.update(...lastTelemetry);
      if (lastCalibration) real.calibrationBenchPanel.update(...lastCalibration);
      for (const kind of OUTPOST_KINDS) {
        real.outpostPanelByKind(kind).setVisible(visible[kind]);
        setPlaceholderOpen(placeholders[kind], visible[kind]);
      }
    },
    () => disposed,
  );
  function setVisible(kind: OutpostPanelKind, next: boolean): void {
    if (disposed) return;
    visible[kind] = next;
    setPlaceholderOpen(placeholders[kind], next);
    if (real) real.outpostPanelByKind(kind).setVisible(next);
    else if (next) void load();
  }
  const stashPanel: LazyOutpostPanels['stashPanel'] = {
    el: placeholders.stash,
    setVisible: (next) => setVisible('stash', next),
    update: (...args) => {
      if (disposed) return;
      lastStash = args;
      real?.stashPanel.update(...args);
    },
  };
  const hubBountyPanel: LazyOutpostPanels['hubBountyPanel'] = {
    el: placeholders.bounty,
    setVisible: (next) => setVisible('bounty', next),
    update: (...args) => {
      if (disposed) return;
      lastBounties = args;
      real?.hubBountyPanel.update(...args);
    },
    setNotice: (text) => {
      if (disposed) return;
      lastBountyNotice = { set: true, value: text };
      real?.hubBountyPanel.setNotice(text);
    },
  };
  const telemetryWallPanel: LazyOutpostPanels['telemetryWallPanel'] = {
    el: placeholders.telemetry,
    setVisible: (next) => setVisible('telemetry', next),
    update: (...args) => {
      if (disposed) return;
      lastTelemetry = args;
      real?.telemetryWallPanel.update(...args);
    },
  };
  const calibrationBenchPanel: LazyOutpostPanels['calibrationBenchPanel'] = {
    el: placeholders.calibration,
    setVisible: (next) => setVisible('calibration', next),
    update: (...args) => {
      if (disposed) return;
      lastCalibration = args;
      real?.calibrationBenchPanel.update(...args);
    },
  };
  const panels = {
    stash: stashPanel,
    bounty: hubBountyPanel,
    telemetry: telemetryWallPanel,
    calibration: calibrationBenchPanel,
  };
  return {
    stashPanel,
    hubBountyPanel,
    telemetryWallPanel,
    calibrationBenchPanel,
    outpostPanelByKind: (kind) => panels[kind],
    hideOutpostPanel(kind, emitUserClose) {
      if (disposed) return;
      visible[kind] = false;
      setPlaceholderOpen(placeholders[kind], false);
      if (real) real.hideOutpostPanel(kind, emitUserClose);
      else if (emitUserClose) currentCallbacks[kind]?.onClose?.();
    },
    setCallbacks(callbacks) {
      currentCallbacks = callbacks;
      real?.setCallbacks(callbacks);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      real?.dispose();
      real = null;
      for (const node of Object.values(placeholders)) node.remove();
    },
    warm: load,
  };
}

export interface LazyControlsHelp extends LazyWarmable {
  readonly el: HTMLElement;
  update(keybinds?: Keybinds, open?: boolean): void;
  dispose(): void;
}

export function createLazyControlsHelp(
  loader: () => Promise<Pick<typeof import('./controlsHelp'), 'createControlsHelp'>> = () =>
    import('./controlsHelp'),
): LazyControlsHelp {
  const placeholder = createPlaceholder('controls-help');
  let real: ControlsHelpInstance | null = null;
  let disposed = false;
  let shown = false;
  let hasKeybinds = false;
  let lastKeybinds: Keybinds | undefined;
  const load = createDeferredLoad(
    'controlsHelp',
    loader,
    ({ createControlsHelp }) => {
      real = createControlsHelp();
      placeholder.replaceChildren(real.el);
      if (hasKeybinds) real.update(lastKeybinds);
      setPlaceholderOpen(placeholder, true);
    },
    () => disposed,
  );
  return {
    el: placeholder,
    update(keybinds?: Keybinds, open = false) {
      if (disposed) return;
      lastKeybinds = keybinds;
      hasKeybinds = true;
      const opening = open && !shown;
      shown = open;
      if (open) setPlaceholderOpen(placeholder, true);
      if (real) real.update(keybinds);
      else if (opening) void load();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      real = null;
      placeholder.remove();
    },
    warm: load,
  };
}
const scheduleIdleSlice = (task: () => void, idleMs: number, fallbackMs: number): (() => void) => {
  if (typeof globalThis.requestIdleCallback === 'function') {
    const id = globalThis.requestIdleCallback(task, { timeout: idleMs });
    return () => globalThis.cancelIdleCallback?.(id);
  }
  const id = setTimeout(task, fallbackMs);
  return () => clearTimeout(id);
};
/** Triggers background warming of all lazy HUD panels immediately. */
export async function warmLazyPanels(panels: readonly LazyWarmable[]): Promise<void> {
  for (const panel of panels) await panel.warm();
}
/** Warms lazy HUD panels one per idle callback (or timer fallback) and cancels on `signal`. */
export function scheduleLazyPanelWarm(panels: readonly LazyWarmable[], signal?: AbortSignal): () => void {
  if (signal?.aborted || panels.length === 0) return () => {};
  let cancelled = false;
  let index = 0;
  let cancelSlice: (() => void) | null = null;
  const step = (): void => {
    cancelSlice = null;
    if (cancelled || signal?.aborted || index >= panels.length) return;
    const panel = panels[index++];
    if (!panel) return;
    void panel
      .warm()
      .catch(() => {})
      .finally(() => {
        if (cancelled || signal?.aborted || index >= panels.length) return;
        cancelSlice = scheduleIdleSlice(step, 2000, 100);
      });
  };
  cancelSlice = scheduleIdleSlice(step, 4000, 2000);
  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    cancelSlice?.();
    cancelSlice = null;
    signal?.removeEventListener('abort', cancel);
  };
  signal?.addEventListener('abort', cancel, { once: true });
  return cancel;
}
