import { statSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SURFACES } from '../../../src/engine/assets/manifest';
import { bindPreloadRenderer, createPlaceDownloads } from '../../../src/game/game/placeDownloads';
import { createBossHud } from '../../../src/game/hud/bossHud';
import type { BossHudState } from '../../../src/game/hud/bossHudState';
import { type LazyWarmable, scheduleLazyPanelWarm } from '../../../src/game/hud/lazyPanels';
import { neededSets } from '../../../src/game/view/level/neededSets';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { createSim, destroySim } from '../../../src/sim/create';

const ktx2State = vi.hoisted(() => ({ enabled: false }));
const warmupSpies = vi.hoisted(() => ({
  neonEnvironment: vi.fn(),
  warmCombatOnce: vi.fn(() => 0),
}));

vi.mock('../../../src/engine/assets/ktx2', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/engine/assets/ktx2')>();
  return {
    ...actual,
    shouldUseKtx2Textures: () => ktx2State.enabled,
  };
});

vi.mock('../../../src/game/game/levelGenAsync', () => ({
  pregenerateLevel: vi.fn(async () => undefined),
  disposeLevelGenWorker: vi.fn(),
}));

vi.mock('../../../src/engine/assets/loader', () => ({
  loadKitDetails: vi.fn(async () => ({})),
  loadCharacter: vi.fn(async () => undefined),
  loadSurface: vi.fn(async () => undefined),
  loadPropModel: vi.fn(async () => undefined),
  setActiveAssetScope: vi.fn(),
}));

vi.mock('../../../src/game/view/level/atmosphere/environment', () => ({
  neonEnvironment: warmupSpies.neonEnvironment,
}));

vi.mock('../../../src/sim/combatWarmup', () => ({
  warmCombatOnce: warmupSpies.warmCombatOnce,
}));

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  toggle(cls: string, force?: boolean): boolean {
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class StubElement {
  tagName: string;
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector.startsWith('.')) {
          const cls = selector.slice(1).split(/[\s>]+/)[0] ?? '';
          if (child.classList.contains(cls)) out.push(child);
        } else if (selector.startsWith('[data-testid=')) {
          const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('data-testid') === id) out.push(child);
        } else if (child.tagName === selector.toUpperCase()) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installStubDom() {
  const head = new StubElement('head');
  const body = new StubElement('body');
  const doc = {
    head,
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelectorAll: (selector: string) => body.querySelectorAll(selector),
  };
  vi.stubGlobal('document', doc);
  return { head, body };
}

async function flushMicrotasks(turns = 8): Promise<void> {
  for (let i = 0; i < turns; i++) await Promise.resolve();
}

afterEach(() => {
  ktx2State.enabled = false;
  warmupSpies.neonEnvironment.mockReset();
  warmupSpies.warmCombatOnce.mockReset();
  bindPreloadRenderer(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('WebGPU KTX2 prefetch alignment (placeFiles)', () => {
  test('prefetches .ktx2 surface siblings when shouldUseKtx2Textures() is true, and .webp when false', async () => {
    const tilesetId = 'corroded_noir' as const;
    const expectedWebpSurfaces = [
      ...new Set(
        neededSets(TILESETS[tilesetId]).flatMap((surface) => {
          const { color, normal, orm, emissive } = SURFACES[surface];
          return [color, normal, orm, ...(emissive ? [emissive] : [])].map((p) =>
            p.replace(/^\/?(public\/)?/, ''),
          );
        }),
      ),
    ];
    expect(expectedWebpSurfaces.length).toBeGreaterThan(0);

    ktx2State.enabled = true;
    const ktx2Files = await placeFiles(tilesetId, 'low', 'level');
    for (const webpPath of expectedWebpSurfaces) {
      const ktx2Path = webpPath.replace(/\.webp$/i, '.ktx2');
      expect(ktx2Files).toContain(ktx2Path);
      expect(ktx2Files).not.toContain(webpPath);
    }
    // Non-surface murals remain .webp.
    expect(ktx2Files.some((f) => f.startsWith('assets/murals/') && f.endsWith('.webp'))).toBe(true);

    ktx2State.enabled = false;
    const webpFiles = await placeFiles(tilesetId, 'low', 'level');
    for (const webpPath of expectedWebpSurfaces) {
      const ktx2Path = webpPath.replace(/\.webp$/i, '.ktx2');
      expect(webpFiles).toContain(webpPath);
      expect(webpFiles).not.toContain(ktx2Path);
    }
  });
});

describe('Boss HUD compositor-only fills', () => {
  test('animates HP and stagger fills with transform scaleX instead of width and avoids repeating-linear-gradient', () => {
    const { head, body } = installStubDom();
    const hud = createBossHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    const cssText = head.querySelector('[data-testid=boss-hud-style]')?.textContent ?? '';
    expect(cssText).not.toContain('repeating-linear-gradient');
    expect(cssText).not.toContain('transition: width');
    expect(cssText).toContain('transform-origin: left center');
    expect(cssText).toContain('transition: transform 140ms linear');
    expect(cssText).toContain('transition: transform 120ms linear');

    const boss: BossHudState = {
      id: 'corroded_noir',
      name: 'WARDEN-01',
      level: 10,
      active: true,
      defeated: false,
      hp: 625,
      maxHp: 1000,
      phase: 2,
      status: 'active',
      staggerGauge: 35,
      staggered: false,
      enraged: false,
    };
    hud.update(boss, 10);

    const hpFill = el.querySelector('[data-testid=boss-hud-hp-fill]');
    const staggerFill = el.querySelector('[data-testid=boss-hud-stagger-fill]');
    expect(hpFill?.style.getPropertyValue('transform')).toBe('scaleX(0.625)');
    expect(hpFill?.style.getPropertyValue('width')).toBe('');
    expect(staggerFill?.style.getPropertyValue('transform')).toBe('scaleX(0.35)');
    expect(staggerFill?.style.getPropertyValue('width')).toBe('');

    hud.dispose();
  });
});

describe('Staggered idle warmup queues', () => {
  test('scheduleLazyPanelWarm warms one panel per idle callback and stops cleanly on abort', async () => {
    const queue = new Map<number, () => void>();
    let nextId = 1;
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    });
    const cancelIdle = vi.fn((id: number) => {
      queue.delete(id);
    });
    vi.stubGlobal('cancelIdleCallback', cancelIdle);

    const calls: string[] = [];
    const makePanel = (name: string): LazyWarmable => ({
      warm: vi.fn(async () => {
        calls.push(name);
      }),
    });
    const panels = [makePanel('worldMap'), makePanel('outpost'), makePanel('station')];
    const ac = new AbortController();

    scheduleLazyPanelWarm(panels, ac.signal);
    expect(calls).toEqual([]);
    expect(queue.size).toBe(1);

    // Slice 1 warms only panel 0.
    const [firstId, firstCb] = [...queue.entries()][0] ?? [];
    expect(firstCb).toBeDefined();
    queue.delete(firstId as number);
    firstCb?.();
    await flushMicrotasks();
    expect(calls).toEqual(['worldMap']);
    expect(queue.size).toBe(1);

    // Slice 2 warms only panel 1.
    const [secondId, secondCb] = [...queue.entries()][0] ?? [];
    queue.delete(secondId as number);
    secondCb?.();
    await flushMicrotasks();
    expect(calls).toEqual(['worldMap', 'outpost']);
    expect(queue.size).toBe(1);

    // Aborting before slice 3 cancels it and prevents panel 2 from warming.
    const [thirdId] = [...queue.entries()][0] ?? [];
    ac.abort();
    expect(cancelIdle).toHaveBeenCalledWith(thirdId);
    expect(queue.size).toBe(0);
    expect(calls).toEqual(['worldMap', 'outpost']);
  });

  test('placeDownloads splits PMREM neonEnvironment and warmCombatOnce across separate idle slices', async () => {
    installStubDom();
    const queue: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => {
      queue.push(cb);
      return queue.length;
    });
    vi.stubGlobal('cancelIdleCallback', vi.fn());

    const fakeRenderer = {} as Parameters<typeof bindPreloadRenderer>[0];
    bindPreloadRenderer(fakeRenderer);

    const sim = createSim({ scene: 'foundry', seed: 7 });
    const downloads = createPlaceDownloads(async () => [], 'mid', {
      base: '/',
      fetchFile: vi.fn(async () => new Response('ok')),
    });
    try {
      downloads.shown(sim, { onTitle: true, hasProgress: true });
      await vi.waitFor(() => expect(queue.length).toBe(1));

      let envSlice = -1;
      let combatSlice = -1;
      for (let slice = 1; slice <= 4; slice++) {
        await vi.waitFor(() => expect(queue.length).toBe(1));
        const cb = queue.shift();
        cb?.();
        await flushMicrotasks(12);
        if (slice === 3) {
          await vi.waitFor(() => expect(warmupSpies.neonEnvironment).toHaveBeenCalledTimes(1));
          expect(warmupSpies.warmCombatOnce).not.toHaveBeenCalled();
          envSlice = slice;
        }
        if (slice === 4) {
          await vi.waitFor(() => expect(warmupSpies.warmCombatOnce).toHaveBeenCalledTimes(1));
          combatSlice = slice;
        }
      }

      expect(warmupSpies.neonEnvironment).toHaveBeenCalledTimes(1);
      expect(warmupSpies.neonEnvironment).toHaveBeenCalledWith(fakeRenderer);
      expect(warmupSpies.warmCombatOnce).toHaveBeenCalledTimes(1);
      expect(envSlice).toBe(3);
      expect(combatSlice).toBe(4);
      expect(queue).toHaveLength(0);
    } finally {
      downloads.dispose();
      destroySim(sim);
    }
  });
});

test.each([true, false])('the prologue requests only sampled kit maps (KTX2 %s)', async (enabled) => {
  ktx2State.enabled = enabled;
  const files = await placeFiles('corroded_noir', 'high');
  const textures = files.filter((path) => path.startsWith('assets/textures/'));
  const bytes = textures.reduce((sum, path) => sum + statSync(`public/${path}`).size, 0);
  // Reserve 4 MB of the 10 MB place budget for models, the transcoder and other files.
  expect(bytes).toBeLessThan(6_000_000);
  expect(textures.filter((path) => path.includes('/concrete_wall_'))).toEqual([]);
  const ext = enabled ? 'ktx2' : 'webp';
  // No wood is left on objects, so its picture is not fetched.
  expect(textures.filter((path) => path.includes('/plywood_'))).toEqual([]);
  for (const id of ['rust', 'plastic_dark']) {
    const prefix = `assets/textures/${id}_`;
    expect(textures.filter((path) => path.startsWith(prefix))).toEqual([`${prefix}color.${ext}`]);
  }
});
