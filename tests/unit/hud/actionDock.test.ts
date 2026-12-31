import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createActionDock, SKILL_DOCK_LABELS, WEAPON_DOCK_LABELS } from '../../../src/game/hud/actionDock';
import { createHud, createHudStore, initialHudState } from '../../../src/game/hud/index';
import type { HudIntents, HudState } from '../../../src/game/hud/state';

class FakeEl {
  tagName: string;
  children: FakeEl[] = [];
  parentNode: FakeEl | null = null;
  attrs = new Map<string, string>();
  classListSet = new Set<string>();
  styleMap = new Map<string, string>();
  listeners = new Map<string, Array<(e: unknown) => void>>();
  hidden = false;
  disabled = false;
  tabIndex = 0;
  dataset: Record<string, string> = {};
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  ownerDocument: unknown = null;
  private _text = '';

  constructor(tag: string, ownerDocument?: unknown) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = ownerDocument ?? null;
  }

  getContext() {
    return null;
  }

  compareDocumentPosition() {
    return 0;
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(v: string) {
    this._text = String(v);
    this.children = [];
  }

  get className(): string {
    return Array.from(this.classListSet).join(' ');
  }

  set className(v: string) {
    this.classListSet = new Set(v.split(/\s+/).filter(Boolean));
  }

  classList = {
    add: (...cls: string[]) => {
      for (const c of cls) this.classListSet.add(c);
    },
    remove: (...cls: string[]) => {
      for (const c of cls) this.classListSet.delete(c);
    },
    toggle: (c: string, force?: boolean) => {
      const next = force ?? !this.classListSet.has(c);
      if (next) this.classListSet.add(c);
      else this.classListSet.delete(c);
      return next;
    },
    contains: (c: string) => this.classListSet.has(c),
  };

  style = {
    setProperty: (k: string, v: string) => this.styleMap.set(k, v),
    removeProperty: (k: string) => this.styleMap.delete(k),
    getPropertyValue: (k: string) => this.styleMap.get(k) ?? '',
  };

  setAttribute(k: string, v: string) {
    if (k === 'class') this.className = v;
    else this.attrs.set(k, String(v));
  }

  getAttribute(k: string): string | null {
    if (k === 'class') return this.className;
    return this.attrs.get(k) ?? null;
  }

  removeAttribute(k: string) {
    this.attrs.delete(k);
  }

  hasAttribute(k: string): boolean {
    if (k === 'class') return this.classListSet.size > 0;
    return this.attrs.has(k);
  }

  append(...nodes: Array<FakeEl | string>) {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this._text += n;
      } else {
        n.parentNode = this;
        this.children.push(n);
      }
    }
  }

  replaceChildren(...nodes: Array<FakeEl | string>) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  appendChild(n: FakeEl) {
    this.append(n);
    return n;
  }

  insertBefore(n: FakeEl, ref: FakeEl | null) {
    n.parentNode = this;
    const idx = ref ? this.children.indexOf(ref) : -1;
    if (idx >= 0) this.children.splice(idx, 0, n);
    else this.children.push(n);
    return n;
  }

  removeChild(n: FakeEl) {
    const idx = this.children.indexOf(n);
    if (idx >= 0) this.children.splice(idx, 1);
    n.parentNode = null;
    return n;
  }

  remove() {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  addEventListener(type: string, fn: (e: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: unknown) => void) {
    const list = this.listeners.get(type);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }

  click() {
    for (const fn of this.listeners.get('click') ?? []) {
      fn({ target: this, preventDefault() {}, stopPropagation() {} });
    }
  }

  querySelectorAll(sel: string): FakeEl[] {
    const out: FakeEl[] = [];
    const visit = (node: FakeEl) => {
      for (const c of node.children) {
        if (matches(c, sel)) out.push(c);
        visit(c);
      }
    };
    visit(this);
    return out;
  }

  querySelector(sel: string): FakeEl | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

function matches(el: FakeEl, sel: string): boolean {
  const attrMatch = sel.match(/^\[([a-zA-Z0-9_-]+)=["']?([^"'\]]+)["']?\]$/);
  if (attrMatch) {
    return el.getAttribute(attrMatch[1] ?? '') === attrMatch[2];
  }
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  return el.tagName.toLowerCase() === sel.toLowerCase();
}

function makeFakeDoc() {
  const doc: Record<string, unknown> = {};
  const head = new FakeEl('head', doc);
  const body = new FakeEl('body', doc);
  const docEl = new FakeEl('html', doc);
  Object.assign(doc, {
    head,
    body,
    documentElement: docEl,
    activeElement: body,
    createElement: (tag: string) => new FakeEl(tag, doc),
    createElementNS: (_ns: string, tag: string) => {
      const el = new FakeEl(tag, doc);
      el.namespaceURI = _ns;
      return el;
    },
    createTextNode: (t: string) => t,
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: (sel: string) => body.querySelector(sel) ?? head.querySelector(sel),
    querySelectorAll: (sel: string) => [...body.querySelectorAll(sel)],
  });
  return doc;
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    settings: vi.fn(),
    toggleInventory: vi.fn(),
    uiSound: vi.fn(),
    activateSkill: vi.fn(),
  };
}

describe('Compact Unified Action + 4-Skill Dock (Variant A)', () => {
  const origDoc = globalThis.document;
  const origWin = globalThis.window;

  beforeEach(() => {
    const doc = makeFakeDoc();
    (globalThis as unknown as { document: unknown }).document = doc;
    (globalThis as unknown as { window: unknown }).window = {
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false }),
      location: { search: '' },
    };
  });

  afterEach(() => {
    (globalThis as unknown as { document: unknown }).document = origDoc;
    (globalThis as unknown as { window: unknown }).window = origWin;
  });

  test('renders unified vitals rail, core actions, 4 configurable skills, stim, and utility buttons in one dock', () => {
    const intents = makeIntents();
    const onToggleSkillLoadout = vi.fn();
    const dock = createActionDock(intents, { onToggleSkillLoadout });
    const el = dock.el as unknown as FakeEl;

    expect(el.classList.contains('action-dock')).toBe(true);
    expect(el.querySelector('.dock-vitals')).not.toBeNull();
    expect(el.querySelector('.dock-row')).not.toBeNull();
    expect(el.querySelector('.dock-meters')).not.toBeNull();

    // 4 configurable skill slots inside the same row
    for (let i = 0; i < 4; i++) {
      expect(el.querySelector(`[data-testid="skill-slot-${i}"]`)).not.toBeNull();
    }
    for (const id of ['dock-level', 'dock-hp', 'dock-energy']) {
      expect(el.querySelector(`[data-testid="${id}"]`)).not.toBeNull();
    }
    expect(el.querySelector('[data-testid="hud-stims"]')).not.toBeNull();
    const skillsBtn = el.querySelector('[data-testid="hotbar-skills-btn"]');
    expect(skillsBtn).not.toBeNull();
    expect(skillsBtn?.textContent).toContain('SKILLS');

    const state: HudState = {
      ...initialHudState(),
      flow: 'playing',
      hp: 142,
      hpMax: 160,
      energy: 20,
      energyMax: 100,
      stims: 4,
      compliance: 40,
      friction: 65,
      skills: {
        energy: 20,
        slots: [
          {
            skillId: 'arc_discharge',
            name: 'Arc Discharge',
            code: 'ARC',
            energyCost: 25,
            cooldownSteps: 0,
            ready: true,
          },
          {
            skillId: 'rig_overclock',
            name: 'Rig Overclock',
            code: 'OVR',
            energyCost: 12,
            cooldownSteps: 90,
            cooldownPct: 0.5,
            ready: false,
          },
          { skillId: null },
          { skillId: null },
        ],
      },
    };
    dock.update(state);

    // Both ratings already run from 0 to 100 (Collex-d25s)
    expect(el.querySelector('.dock-meter-comp')?.style.getPropertyValue('width')).toBe('40%');
    expect(el.querySelector('.dock-meter-fric')?.style.getPropertyValue('width')).toBe('65%');

    // Energy insufficiency flag on slot 0 (cost 25 > energy 20)
    const slot0 = el.querySelector('[data-testid="skill-slot-0"]');
    expect(slot0?.getAttribute('data-insufficient-energy')).toBe('true');
    slot0?.click();
    expect(intents.activateSkill).toHaveBeenCalledWith(0);

    // Slot 1 has enough energy (12 <= 20) and shows cooldown
    const slot1 = el.querySelector('[data-testid="skill-slot-1"]');
    expect(slot1?.getAttribute('data-insufficient-energy')).toBe('false');
    expect(slot1?.getAttribute('data-on-cooldown')).toBe('true');

    // Clicking an empty slot (slot 2) opens Skill Loadout Configurator
    const slot2 = el.querySelector('[data-testid="skill-slot-2"]');
    expect(slot2?.getAttribute('data-empty')).toBe('true');
    slot2?.click();
    expect(onToggleSkillLoadout).toHaveBeenCalledTimes(1);

    // Ready stim shows no supply count.
    const stimEl = el.querySelector('[data-testid="hud-stims"]');
    expect(stimEl?.textContent).not.toContain('4');
    stimEl?.click();
    expect(intents.command).toHaveBeenCalledWith({ type: 'useStim' });

    dock.dispose();
  });

  test('createHud deduplicates [data-testid="hud-stims"] and sets data-hud-context & data-hud-autofade', () => {
    const root = new FakeEl('div');
    const store = createHudStore();
    const intents = makeIntents();
    const hud = createHud(root as unknown as HTMLElement, store, intents);

    store.setState({
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      stimCooldown: 5,
      settings: {
        ...initialHudState().settings,
        hudAutoFade: true,
      },
    });

    const hudEl = root.querySelector('[data-testid="hud-root"]');
    expect(hudEl?.getAttribute('data-hud-context')).toBe('hub');
    expect(hudEl?.getAttribute('data-hud-autofade')).toBe('true');

    const stimNodes = root.querySelectorAll('[data-testid="hud-stims"]');
    expect(stimNodes).toHaveLength(1);
    expect(stimNodes[0]?.textContent).toContain('5s');

    store.setState({
      ...store.getState(),
      scene: 'tenement',
    });
    expect(hudEl?.getAttribute('data-hud-context')).toBe('combat');

    hud.dispose();
  });

  test('every skill and weapon class has a unique one-word dock label of at most 7 characters', () => {
    for (const labels of [SKILL_DOCK_LABELS, WEAPON_DOCK_LABELS]) {
      const values = Object.values(labels);
      expect(new Set(values).size).toBe(values.length);
      for (const label of values) expect(label).toMatch(/^[A-Z]{3,7}$/);
    }
    const dock = createActionDock(makeIntents());
    dock.update({
      ...initialHudState(),
      skills: { energy: 100, slots: [{ skillId: 'cryo_vent' }] } as unknown as HudState['skills'],
    });
    const slot = (dock.el as unknown as FakeEl).querySelector('[data-testid="skill-slot-0"]');
    expect((dock.el as unknown as FakeEl).querySelector('[role=tooltip]')?.textContent).toContain(
      'Cryo-Aerosol Vent',
    );
    expect(slot?.getAttribute('aria-description')).toContain('Skill slot 1: Cryo-Aerosol Vent');
    dock.dispose();
  });

  test('high-contrast-telemetry skin resolves the idle auto-fade opacity to 1', () => {
    const css = readFileSync('src/game/hud/skinTokens.css', 'utf8');
    const block = css.match(/\[data-ui-skin="high-contrast-telemetry"\][^{]*\{([^}]*)\}/)?.[1];
    expect(block).toMatch(/--ui-hud-idle-opacity:\s*1;/);
  });
});
