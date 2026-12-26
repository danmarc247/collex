// Scenario: Boot bundle gzip drops significantly below 960 KB while lazy modals open cleanly on demand

import { afterEach, describe, expect, test, vi } from 'vitest';
import { initialHudState } from '../../../src/game/hud/initialState';
import {
  createLazyControlsHelp,
  createLazyOutpostPanels,
  createLazySkillLoadoutPanel,
  createLazyStationPanel,
  createLazyWorldMap,
  scheduleLazyPanelWarm,
  warmLazyPanels,
} from '../../../src/game/hud/lazyPanels';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import type { Ui } from '../../../src/game/hud/ui';

class StubElement {
  readonly tagName: string;
  readonly attributes = new Map<string, string>();
  readonly style: Record<string, string> = {};
  readonly children: StubElement[] = [];
  parentNode: StubElement | null = null;
  hidden = false;
  textContent = '';

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
    if (name === 'hidden') this.hidden = true;
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.textContent += node;
      } else {
        node.remove();
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) child.parentNode = null;
    this.children.length = 0;
    this.textContent = '';
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }
}

function installStubDom() {
  const doc = {
    createElement: (tag: string) => new StubElement(tag),
  };
  vi.stubGlobal('document', doc);
  return { doc, root: new StubElement('div') };
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lazy HUD modal proxies', () => {
  test('worldMap: mounts hidden placeholder, loads on open, replays latest HudState, and disposes cleanly', async () => {
    const { root } = installStubDom();
    const intents = makeIntents();
    const pending = deferred<typeof import('../../../src/game/hud/worldMap')>();
    const loader = vi.fn(() => pending.promise);

    const realEl = new StubElement('div');
    const updateSpy = vi.fn();
    const setOpenSpy = vi.fn();
    const disposeSpy = vi.fn();
    let realOpen = false;

    const proxy = createLazyWorldMap(intents, loader);
    root.append(proxy.dialog.el as unknown as StubElement);

    expect(proxy.dialog.el.hidden).toBe(true);
    expect(loader).not.toHaveBeenCalled();

    // Update before open caches state without triggering import()
    const state1: HudState = { ...initialHudState(), flow: 'playing', depth: 2 };
    proxy.update(state1);
    expect(loader).not.toHaveBeenCalled();

    // Opening triggers dynamic import() once
    proxy.setOpen(true);
    expect(proxy.dialog.el.hidden).toBe(false);
    expect(loader).toHaveBeenCalledTimes(1);

    // State update while loading is replayed once resolved
    const state2: HudState = { ...initialHudState(), flow: 'playing', depth: 3 };
    proxy.update(state2);

    pending.resolve({
      createWorldMap: () => ({
        dialog: {
          el: realEl as unknown as HTMLElement,
          body: realEl as unknown as HTMLElement,
          header: realEl as unknown as HTMLElement,
          titleEl: realEl as unknown as HTMLElement,
          isOpen: () => realOpen,
          setOpen: (v: boolean) => {
            realOpen = v;
            setOpenSpy(v);
          },
          setOnBackdropDismiss: vi.fn(),
          dispose: disposeSpy,
        },
        isOpen: () => realOpen,
        setOpen: (v: boolean) => {
          realOpen = v;
          setOpenSpy(v);
        },
        toggle: () => {
          realOpen = !realOpen;
        },
        update: updateSpy,
      }),
    } as unknown as typeof import('../../../src/game/hud/worldMap'));

    await proxy.warm();

    expect((proxy.dialog.el as unknown as StubElement).children).toEqual([realEl]);
    expect(updateSpy).toHaveBeenCalledWith(state2);
    expect(setOpenSpy).toHaveBeenCalledWith(true);

    proxy.dialog.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(root.children).toHaveLength(0);
  });

  test('stationPanel: replays openStation state on resolution and guards disposal during in-flight import', async () => {
    const { root } = installStubDom();
    const intents = makeIntents();
    const ui = {} as Ui;

    // 1. In-flight disposal guard
    const pending1 = deferred<typeof import('../../../src/game/hud/stations/index')>();
    const createSpy1 = vi.fn();
    const proxy1 = createLazyStationPanel(ui, intents, () => pending1.promise);
    root.append(proxy1.dialog.el as unknown as StubElement);

    proxy1.update({ ...initialHudState(), flow: 'playing', openStation: 'merchant' });
    proxy1.dialog.dispose();
    expect(root.children).toHaveLength(0);

    pending1.resolve({
      createStationPanel: createSpy1,
    } as unknown as typeof import('../../../src/game/hud/stations/index'));
    await Promise.resolve();
    await Promise.resolve();

    expect(createSpy1).not.toHaveBeenCalled();
    expect((proxy1.dialog.el as unknown as StubElement).children).toHaveLength(0);

    // 2. Normal load + state replay
    const pending2 = deferred<typeof import('../../../src/game/hud/stations/index')>();
    const realEl = new StubElement('div');
    const updateSpy = vi.fn();
    const proxy2 = createLazyStationPanel(ui, intents, () => pending2.promise);
    root.append(proxy2.dialog.el as unknown as StubElement);

    const openState: HudState = { ...initialHudState(), flow: 'playing', openStation: 'gate' };
    proxy2.update(openState);
    expect(proxy2.dialog.el.hidden).toBe(false);

    pending2.resolve({
      createStationPanel: () => ({
        dialog: {
          el: realEl as unknown as HTMLElement,
          body: realEl as unknown as HTMLElement,
          header: realEl as unknown as HTMLElement,
          titleEl: realEl as unknown as HTMLElement,
          isOpen: () => true,
          setOpen: vi.fn(),
          setOnBackdropDismiss: vi.fn(),
          dispose: vi.fn(),
        },
        update: updateSpy,
        isOpen: () => true,
      }),
    } as unknown as typeof import('../../../src/game/hud/stations/index'));

    await proxy2.warm();
    expect(updateSpy).toHaveBeenCalledWith(openState);
    expect((proxy2.dialog.el as unknown as StubElement).children).toEqual([realEl]);
  });

  test('skillLoadoutPanel: stays idle while closed, loads on open, and disposes before load cleanly', async () => {
    const { root } = installStubDom();
    const loader = vi.fn(async () => {
      const realEl = new StubElement('div');
      const dialogEl = new StubElement('div');
      return {
        createSkillLoadoutPanel: () => ({
          el: realEl as unknown as HTMLElement,
          dialogEl: dialogEl as unknown as HTMLElement,
          update: vi.fn(),
          isOpen: () => true,
          getSelectedSlot: () => 2 as const,
          getSelectedSkillId: () => 'rebar_sweep',
          dispose: vi.fn(),
        }),
      } as unknown as typeof import('../../../src/game/hud/skillLoadoutPanel');
    });

    const proxy = createLazySkillLoadoutPanel(
      {
        onAssignSkill: vi.fn(),
        onSwapSlots: vi.fn(),
        onClose: vi.fn(),
      },
      loader,
    );
    root.append(proxy.el as unknown as StubElement);

    // Closed update does not load
    proxy.update(initialHudState(), false);
    expect(loader).not.toHaveBeenCalled();

    // Open triggers load
    proxy.update(initialHudState(), true);
    await proxy.warm();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(proxy.getSelectedSlot()).toBe(2);
    expect(proxy.getSelectedSkillId()).toBe('rebar_sweep');

    // Dispose before load never triggers loader
    const loader2 = vi.fn();
    const proxy2 = createLazySkillLoadoutPanel(
      {
        onAssignSkill: vi.fn(),
        onSwapSlots: vi.fn(),
        onClose: vi.fn(),
      },
      loader2,
    );
    proxy2.dispose();
    proxy2.update(initialHudState(), true);
    await proxy2.warm();
    expect(loader2).not.toHaveBeenCalled();
  });

  test('outpostPanels: caches updates before open and replays them when loaded', async () => {
    const { root } = installStubDom();
    const intents = makeIntents();
    const stashUpdate = vi.fn();
    const bountyNotice = vi.fn();
    const stashVisible = vi.fn();
    const disposeSpy = vi.fn();

    const loader = vi.fn(async () => {
      const makeStub = (setVisible: (v: boolean) => void) => ({
        el: new StubElement('div') as unknown as HTMLElement,
        setVisible,
        update: stashUpdate,
        setNotice: bountyNotice,
        dispose: vi.fn(),
      });
      const panels = {
        stash: makeStub(stashVisible),
        bounty: makeStub(vi.fn()),
        telemetry: makeStub(vi.fn()),
        calibration: makeStub(vi.fn()),
      };
      return {
        createOutpostPanels: () => ({
          stashPanel: panels.stash,
          hubBountyPanel: panels.bounty,
          telemetryWallPanel: panels.telemetry,
          calibrationBenchPanel: panels.calibration,
          outpostPanelByKind: (kind: keyof typeof panels) => panels[kind],
          hideOutpostPanel: vi.fn(),
          setCallbacks: vi.fn(),
          dispose: disposeSpy,
        }),
      } as unknown as typeof import('../../../src/game/hud/outpostPanels');
    });

    const outpost = createLazyOutpostPanels(
      root as unknown as HTMLElement,
      intents,
      vi.fn(),
      undefined,
      loader,
    );
    root.append(
      outpost.stashPanel.el as unknown as StubElement,
      outpost.hubBountyPanel.el as unknown as StubElement,
      outpost.telemetryWallPanel.el as unknown as StubElement,
      outpost.calibrationBenchPanel.el as unknown as StubElement,
    );

    const vm = { scrip: 123 } as never;
    outpost.stashPanel.update(vm);
    outpost.hubBountyPanel.setNotice('Claimed!');
    expect(loader).not.toHaveBeenCalled();

    outpost.outpostPanelByKind('stash').setVisible(true);
    await outpost.warm();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(stashUpdate).toHaveBeenCalledWith(vm);
    expect(bountyNotice).toHaveBeenCalledWith('Claimed!');
    expect(stashVisible).toHaveBeenCalledWith(true);

    outpost.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(root.children).toHaveLength(0);
  });

  test('a panel that cannot load asks once per opening, not on every update', async () => {
    installStubDom();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const loader = vi.fn(() => Promise.reject(new Error('offline')));
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    const station = createLazyStationPanel({} as Ui, makeIntents(), loader);
    const skills = createLazySkillLoadoutPanel(
      { onAssignSkill: vi.fn(), onSwapSlots: vi.fn(), onClose: vi.fn() },
      loader,
    );
    const help = createLazyControlsHelp(loader);
    const show: ((open: boolean) => void)[] = [
      (open) => station.update({ ...initialHudState(), openStation: open ? 'merchant' : null }),
      (open) => skills.update(initialHudState(), open),
      (open) => help.update(undefined, open),
    ];
    for (const update of show) {
      loader.mockClear();
      for (let i = 0; i < 5; i++) {
        update(true);
        await settle();
      }
      expect(loader).toHaveBeenCalledTimes(1);
      update(false);
      update(true);
      await settle();
      expect(loader).toHaveBeenCalledTimes(2);
    }
    errors.mockRestore();
  });

  test('controlsHelp & warmLazyPanels: stays idle until pause or idle warm, and respects AbortSignal', async () => {
    installStubDom();
    const updateSpy = vi.fn();
    const loader = vi.fn(async () => ({
      createControlsHelp: () => ({
        el: new StubElement('dl') as unknown as HTMLDListElement,
        update: updateSpy,
      }),
    }));

    const help = createLazyControlsHelp(loader);
    help.update({ jump: ['Space'] } as never, false);
    expect(loader).not.toHaveBeenCalled();

    // Cancelled before idle callback runs -> never warms
    const ac = new AbortController();
    const idleCallbacks: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => {
      idleCallbacks.push(cb);
      return 42;
    });
    const cancelIdle = vi.fn();
    vi.stubGlobal('cancelIdleCallback', cancelIdle);

    scheduleLazyPanelWarm([help], ac.signal);
    ac.abort();
    expect(cancelIdle).toHaveBeenCalledWith(42);
    for (const cb of idleCallbacks) cb();
    expect(loader).not.toHaveBeenCalled();

    // Direct warm loads and replays latest bindings
    await warmLazyPanels([help]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith({ jump: ['Space'] });
  });
});
