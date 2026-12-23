import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ORBITAL_GLITCH_VARIANTS } from '../../../src/engine/orbitalGlitchVariants';
import {
  createVfxPreviewController,
  listVfxByCategory,
  VFX_CATEGORIES,
  VFX_REGISTRY,
} from '../../../src/engine/vfxRegistry';
import {
  createVfxTabMount,
  mountVfxTab,
  VFX_PREVIEW_EVENT,
  type VfxPreviewEventDetail,
} from '../../../src/game/hud/debug/vfxTab';
import type { HudIntents } from '../../../src/game/hud/state';

class StubClassList {
  private readonly set = new Set<string>();

  contains(cls: string): boolean {
    return this.set.has(cls);
  }

  add(...classes: string[]): void {
    for (const cls of classes) {
      if (cls) this.set.add(cls);
    }
  }

  remove(...classes: string[]): void {
    for (const cls of classes) {
      this.set.delete(cls);
    }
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
  id = '';
  value = '';
  type = '';
  hidden = false;
  disabled = false;
  textContent = '';
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  classList = new StubClassList();
  private readonly attrs = new Map<string, string>();
  private readonly listeners = new Map<string, Array<(e: Event) => void>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  set className(val: string) {
    this.attrs.set('class', val);
    this.classList = new StubClassList();
    for (const cls of val.split(/\s+/).filter(Boolean)) {
      this.classList.add(cls);
    }
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, val: string): void {
    this.attrs.set(name, val);
    if (name === 'id') this.id = val;
    if (name === 'type') this.type = val;
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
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
    if (name === 'disabled') this.disabled = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.textContent += node;
      } else {
        node.parentElement = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) {
      child.parentElement = null;
    }
    this.children = [];
    this.textContent = '';
    this.append(...nodes);
  }

  addEventListener(type: string, fn: (e: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => entry !== fn),
    );
  }

  dispatchEvent(evt: Event): boolean {
    for (const fn of [...(this.listeners.get(evt.type) ?? [])]) {
      fn(evt);
    }
    return !evt.defaultPrevented;
  }

  click(): void {
    if (this.disabled) return;
    this.dispatchEvent(new Event('click'));
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (node: StubElement): void => {
      for (const child of node.children) {
        if (matchesAttrSelector(child, selector)) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function matchesAttrSelector(el: StubElement, selector: string): boolean {
  const attrMatch = selector.match(/^\[([a-zA-Z0-9_-]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
  if (attrMatch) {
    const [, name, expected] = attrMatch;
    if (!name) return false;
    const actual = el.getAttribute(name);
    if (expected === undefined) return actual !== null;
    return actual === expected;
  }
  if (selector.startsWith('.')) {
    return el.classList.contains(selector.slice(1));
  }
  return el.tagName === selector.toUpperCase();
}

function installDomEnv() {
  const head = new StubElement('head');
  const body = new StubElement('body');
  const doc = {
    head,
    body,
    createElement: (tag: string) => new StubElement(tag),
    getElementById: (id: string) => {
      for (const root of [head, body]) {
        const found = root.children.find((c) => c.id === id);
        if (found) return found;
      }
      return null;
    },
  };
  const win = new EventTarget();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  return { doc, win };
}

function createStubIntents() {
  const command = vi.fn();
  const uiSound = vi.fn();
  const intents: HudIntents = {
    command,
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound,
    debugAction: vi.fn(() => 'ok'),
  };
  return { intents, command, uiSound };
}

describe('Debug Menu VFX Tab (vfxTab.ts)', () => {
  let win: EventTarget;

  beforeEach(() => {
    ({ win } = installDomEnv());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const mount = (ctx: Parameters<typeof mountVfxTab>[0]) => {
    const t = mountVfxTab(ctx);
    return { ...t, el: t.el as unknown as StubElement };
  };
  const mountCtrl =
    (controller: ReturnType<typeof createVfxPreviewController>) =>
    (ctx: Parameters<typeof mountVfxTab>[0]) => {
      const t = createVfxTabMount(controller)(ctx);
      return { ...t, el: t.el as unknown as StubElement };
    };

  test('renders all VFX_REGISTRY entries including all 14 CW/CCW orbital glitch variants', () => {
    expect(VFX_REGISTRY.length).toBeGreaterThanOrEqual(35);
    expect(ORBITAL_GLITCH_VARIANTS).toHaveLength(14);

    const log = vi.fn();
    const tab = mount({ log });

    const cards = tab.el.querySelectorAll('[data-vfx-id]');
    expect(cards).toHaveLength(VFX_REGISTRY.length);

    const renderedIds = new Set(cards.map((c) => c.getAttribute('data-vfx-id')));
    for (const entry of VFX_REGISTRY) {
      expect(renderedIds.has(entry.id)).toBe(true);
    }

    for (const variant of ORBITAL_GLITCH_VARIANTS) {
      const card = tab.el.querySelector(`[data-vfx-id="${variant.id}"]`);
      expect(card).not.toBeNull();
      const btn = card?.querySelector('[data-vfx-action]');
      expect(btn?.textContent).toBe('TRIGGER');
    }

    expect(tab.el.querySelector('[data-testid="dbg-vfx-summary"]')?.textContent).toBe(
      `SHOWING ${VFX_REGISTRY.length} / ${VFX_REGISTRY.length} VFX`,
    );
    expect(tab.el.querySelector('[data-testid="dbg-vfx-active-count"]')?.textContent).toBe('0 ACTIVE');
    tab.dispose?.();
  });

  test('filters entries by category chips across ALL and all 7 VFX_CATEGORIES', () => {
    const controller = createVfxPreviewController();
    const mount = mountCtrl(controller);
    const log = vi.fn();
    const tab = mount({ log });

    const allChip = tab.el.querySelector('[data-vfx-category="ALL"]');
    expect(allChip?.textContent).toBe(`ALL (${VFX_REGISTRY.length})`);
    expect(allChip?.getAttribute('aria-pressed')).toBe('true');

    for (const category of VFX_CATEGORIES) {
      const chipBtn = tab.el.querySelector(`[data-vfx-category="${category}"]`);
      expect(chipBtn).not.toBeNull();
      chipBtn?.click();

      const expected = listVfxByCategory(category);
      const cards = tab.el.querySelectorAll('[data-vfx-id]');
      expect(cards).toHaveLength(expected.length);
      expect(chipBtn?.getAttribute('aria-pressed')).toBe('true');
      expect(tab.el.querySelector('[data-testid="dbg-vfx-summary"]')?.textContent).toBe(
        `SHOWING ${expected.length} / ${VFX_REGISTRY.length} VFX`,
      );
    }

    allChip?.click();
    expect(tab.el.querySelectorAll('[data-vfx-id]')).toHaveLength(VFX_REGISTRY.length);
    tab.dispose?.();
  });

  test('filters entries via live search box for "CW", "distortion", and "burn"', () => {
    const controller = createVfxPreviewController();
    const mount = mountCtrl(controller);
    const tab = mount({ log: vi.fn() });

    const search = tab.el.querySelector('[data-testid="dbg-vfx-search"]');
    expect(search).not.toBeNull();

    const typeQuery = (q: string) => {
      if (!search) return;
      search.value = q;
      search.dispatchEvent(new Event('input'));
    };

    typeQuery('CW');
    const cwIds = tab.el.querySelectorAll('[data-vfx-id]').map((c) => c.getAttribute('data-vfx-id') ?? '');
    expect(cwIds).toContain('spiral_iris_cw');
    expect(cwIds.some((id) => id.endsWith('_ccw'))).toBe(false);

    typeQuery('distortion');
    const distortionIds = tab.el
      .querySelectorAll('[data-vfx-id]')
      .map((c) => c.getAttribute('data-vfx-id') ?? '');
    const expectedDistortionIds = ORBITAL_GLITCH_VARIANTS.filter((v) => v.glitchProfile === 'distortion').map(
      (v) => v.id,
    );
    expect(distortionIds).toEqual(expectedDistortionIds);

    typeQuery('burn');
    const burnIds = tab.el.querySelectorAll('[data-vfx-id]').map((c) => c.getAttribute('data-vfx-id') ?? '');
    expect(burnIds).toEqual(['ailment_burn_glow']);

    typeQuery('no_such_vfx_entry_xyz');
    expect(tab.el.querySelectorAll('[data-vfx-id]')).toHaveLength(0);
    expect(tab.el.querySelector('[data-testid="dbg-vfx-empty"]')?.textContent).toContain('No VFX entries');

    tab.dispose?.();
  });

  test('dispatches collex:vfx-preview and invokes controller listener on TRIGGER', () => {
    const controller = createVfxPreviewController();
    const onTrigger = vi.fn();
    controller.onTrigger(onTrigger);

    const received: VfxPreviewEventDetail[] = [];
    win.addEventListener(VFX_PREVIEW_EVENT, (evt) => {
      received.push((evt as CustomEvent<VfxPreviewEventDetail>).detail);
    });

    const { intents, uiSound } = createStubIntents();
    const log = vi.fn();
    const tab = mountCtrl(controller)({ intents, log });

    const triggerBtn = tab.el.querySelector('[data-vfx-entry-id="spiral_iris_cw"]');
    expect(triggerBtn?.textContent).toBe('TRIGGER');
    triggerBtn?.click();

    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(controller.getTriggerCount('spiral_iris_cw')).toBe(1);
    expect(tab.el.querySelector('[data-vfx-trigger-count="spiral_iris_cw"]')?.textContent).toBe('×1');
    expect(received).toEqual([
      {
        id: 'spiral_iris_cw',
        category: 'orbital_glitch',
        mode: 'trigger',
        active: true,
      },
    ]);
    expect(uiSound).toHaveBeenCalledWith('click');
    expect(log).toHaveBeenCalledWith(expect.stringContaining('spiral_iris_cw'));

    const combatBtn = tab.el.querySelector('[data-vfx-entry-id="quarks_crit_burst"]');
    combatBtn?.click();
    expect(onTrigger).toHaveBeenCalledTimes(2);
    expect(received[1]).toEqual({
      id: 'quarks_crit_burst',
      category: 'combat_fx',
      mode: 'trigger',
      active: true,
    });

    tab.dispose?.();
  });

  test('handles TOGGLE states, active badge, and CLEAR ALL TOGGLES without touching the simulation', () => {
    const controller = createVfxPreviewController();
    const onToggle = vi.fn();
    controller.onToggle(onToggle);

    const received: VfxPreviewEventDetail[] = [];
    win.addEventListener(VFX_PREVIEW_EVENT, (evt) => {
      received.push((evt as CustomEvent<VfxPreviewEventDetail>).detail);
    });

    const { intents, command } = createStubIntents();
    const tab = mountCtrl(controller)({ intents, log: vi.fn() });

    const burnBtn = tab.el.querySelector('[data-vfx-entry-id="ailment_burn_glow"]');
    const lowHpBtn = tab.el.querySelector('[data-vfx-entry-id="ailment_low_hp_glow"]');
    const activeBadge = tab.el.querySelector('[data-testid="dbg-vfx-active-count"]');
    const clearBtn = tab.el.querySelector('[data-testid="dbg-vfx-clear-toggles"]');

    expect(burnBtn?.textContent).toBe('OFF');
    expect(burnBtn?.getAttribute('aria-pressed')).toBe('false');
    expect(activeBadge?.textContent).toBe('0 ACTIVE');

    // Toggle burn ON -> dispatches collex:vfx-preview + sends no command to the simulation
    burnBtn?.click();
    expect(burnBtn?.textContent).toBe('ACTIVE');
    expect(burnBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(activeBadge?.textContent).toBe('1 ACTIVE');
    expect(command).not.toHaveBeenCalled();
    expect(received[0]).toEqual({
      id: 'ailment_burn_glow',
      category: 'ailment_glow',
      mode: 'toggle',
      active: true,
    });

    // Toggle low_hp ON -> dispatches collex:vfx-preview without apply_ailment
    lowHpBtn?.click();
    expect(lowHpBtn?.textContent).toBe('ACTIVE');
    expect(activeBadge?.textContent).toBe('2 ACTIVE');
    expect(command).not.toHaveBeenCalled();
    expect(received[1]).toEqual({
      id: 'ailment_low_hp_glow',
      category: 'ailment_glow',
      mode: 'toggle',
      active: true,
    });

    // Clear all toggles resets both buttons, badge, controller, and dispatches active:false events
    clearBtn?.click();
    expect(controller.getActiveIds()).toEqual([]);
    expect(activeBadge?.textContent).toBe('0 ACTIVE');
    expect(burnBtn?.textContent).toBe('OFF');
    expect(lowHpBtn?.textContent).toBe('OFF');
    expect(onToggle).toHaveBeenCalledTimes(4);
    expect(received.slice(2)).toEqual([
      { id: 'ailment_burn_glow', category: 'ailment_glow', mode: 'toggle', active: false },
      { id: 'ailment_low_hp_glow', category: 'ailment_glow', mode: 'toggle', active: false },
    ]);

    tab.dispose?.();
  });

  test('an effect that belongs to a place has no button and names the place', () => {
    const tab = mountCtrl(createVfxPreviewController())({ log: vi.fn() });
    const fixed = VFX_REGISTRY.filter((e) => e.seenAt);
    expect(fixed.length).toBeGreaterThan(0);
    for (const entry of fixed) {
      const card = tab.el.querySelector(`[data-vfx-id="${entry.id}"]`);
      expect(card?.querySelector('[data-vfx-action]')).toBeNull();
      expect(card?.querySelector('.dbgx-vfx-place')?.textContent).toBe(`SEE IT: ${entry.seenAt}`);
    }
    tab.dispose?.();
  });

  test('enforces >= 12px typography floor in injected Swiss monochrome styles', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/game/hud/debug/vfxTab.ts'), 'utf8');
    const fontSizes = [...src.matchAll(/font-size\s*:\s*([^;]+);/gi)].map((m) => m[1]?.trim() ?? '');
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const val of fontSizes) {
      for (const pxMatch of val.matchAll(/(\d+(?:\.\d+)?)px\b/g)) {
        expect(Number(pxMatch[1])).toBeGreaterThanOrEqual(12);
      }
    }
  });
});
