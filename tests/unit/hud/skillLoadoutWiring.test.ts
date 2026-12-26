import * as THREE from 'three/webgpu';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { createHud, createHudStore } from '../../../src/game/hud';
import { preloadLazyPanels } from '../../../src/game/hud/lazyPanelCache';

beforeAll(preloadLazyPanels);

import { createOverlayController } from '../../../src/game/hud/overlayMachine';
import type { HudIntents } from '../../../src/game/hud/state';
import { createHudSync } from '../../../src/game/hudSync';
import { createSim, destroySim } from '../../../src/sim/create';
import { CHASSIS_MID_STAGE_LEVEL, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { assignSkillToSlot, swapSkillSlots } from '../../../src/sim/systems/skills';
import { Run } from '../../../src/sim/world/traits';

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  add(...classes: string[]): void {
    for (const c of classes) this.set.add(c);
  }
  remove(...classes: string[]): void {
    for (const c of classes) this.set.delete(c);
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
  nodeName: string;
  nodeType = 1;
  namespaceURI: string | null = 'http://www.w3.org/1999/xhtml';
  ownerDocument: unknown = null;
  id = '';
  type = '';
  tabIndex = -1;
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  dataset: Record<string, string> = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        return this.attrs.get(attrName);
      },
      set: (_target, prop: string, val: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        this.attrs.set(attrName, String(val));
        return true;
      },
    },
  );

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(
    tag: string,
    ownerDocument: unknown = null,
    ns: string | null = 'http://www.w3.org/1999/xhtml',
  ) {
    this.tagName = ns === 'http://www.w3.org/2000/svg' ? tag : tag.toUpperCase();
    this.nodeName = this.tagName;
    this.namespaceURI = ns;
    this.ownerDocument = ownerDocument;
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this.children = [];
    this._text = String(val ?? '');
  }

  get childNodes(): StubElement[] {
    return this.children;
  }

  get firstChild(): StubElement | null {
    return this.children[0] ?? null;
  }

  get nextSibling(): StubElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx >= 0 ? (this.parentElement.children[idx + 1] ?? null) : null;
  }

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      const a = this.parentElement.children.indexOf(this);
      const b = this.parentElement.children.indexOf(other);
      return a < b ? 4 : 2;
    }
    return 4;
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
  }

  getClientRects() {
    return this.hidden ? [] : [{ width: 10, height: 10 }];
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 480, bottom: 480, width: 480, height: 480 };
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, String(value));
    if (name === 'id') this.id = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'class') this.className = String(value);
  }

  setAttributeNS(_ns: string | null, name: string, value: string): void {
    this.setAttribute(name, value);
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

  removeAttributeNS(_ns: string | null, name: string): void {
    this.removeAttribute(name);
  }

  appendChild<T extends StubElement>(child: T): T {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore<T extends StubElement>(child: T, ref: StubElement | null): T {
    if (!ref) return this.appendChild(child);
    if (child.parentElement) child.remove();
    const idx = this.children.indexOf(ref);
    if (idx < 0) return this.appendChild(child);
    child.parentElement = this;
    child.parentNode = this;
    this.children.splice(idx, 0, child);
    return child;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this._text += n;
      } else {
        this.appendChild(n);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of [...this.children]) {
      child.parentElement = null;
      child.parentNode = null;
    }
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.parentNode = null;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  closest(selector: string): StubElement | null {
    if (selector === '[hidden]') {
      let cur: StubElement | null = this;
      while (cur) {
        if (cur.hidden) return cur;
        cur = cur.parentElement;
      }
    }
    return null;
  }

  focus(): void {
    // no-op
  }

  addEventListener(type: string, cb: (e: unknown) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: (e: unknown) => void): void {
    this.listeners.get(type)?.delete(cb);
  }

  click(opts: Record<string, unknown> = {}): void {
    const event = { target: this, preventDefault: () => {}, ...opts };
    for (const cb of [...(this.listeners.get('click') ?? [])]) cb(event);
  }

  getContext(kind: string): Record<string, unknown> | null {
    if (kind !== '2d') return null;
    const noop = () => {};
    return new Proxy(
      {
        createRadialGradient: () => ({ addColorStop: noop }),
        createLinearGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 0 }),
      } as Record<string, unknown>,
      {
        get: (target, prop: string) => (prop in target ? target[prop] : noop),
      },
    );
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

function installDom() {
  const win = Object.assign(new EventTarget(), {
    location: { search: '?test=1' },
    innerWidth: 1280,
    innerHeight: 720,
    HTMLElement: StubElement,
  });
  const doc = Object.assign(new EventTarget(), {
    documentElement: null as unknown as StubElement,
    head: null as unknown as StubElement,
    body: null as unknown as StubElement,
    activeElement: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector),
    querySelectorAll: (selector: string) => doc.body.querySelectorAll(selector),
  });
  const head = new StubElement('head', doc);
  const body = new StubElement('body', doc);
  doc.documentElement = new StubElement('html', doc);
  doc.documentElement.appendChild(head);
  doc.documentElement.appendChild(body);
  doc.head = head;
  doc.body = body;
  doc.activeElement = body;
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('Element', StubElement);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return { win, head, body, doc };
}

function dispatchWindowKey(
  win: EventTarget,
  key: string,
  code: string,
  extra: Record<string, unknown> = {},
): void {
  const ev = new Event('keydown', { cancelable: true }) as unknown as Record<string, unknown>;
  ev.key = key;
  ev.code = code;
  ev.repeat = false;
  ev.ctrlKey = false;
  ev.metaKey = false;
  ev.altKey = false;
  for (const [k, v] of Object.entries(extra)) {
    Object.defineProperty(ev, k, { value: v, configurable: true });
  }
  win.dispatchEvent(ev as unknown as Event);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Skill Loadout overlayMachine transitions', () => {
  test('TOGGLE_SKILL_LOADOUT opens and closes, ESCAPE dismisses, and mutual exclusion holds with inventory/map/options', () => {
    const ctrl = createOverlayController();
    try {
      expect(ctrl.state).toBe('none');

      ctrl.send({ type: 'TOGGLE_SKILL_LOADOUT' });
      expect(ctrl.state).toBe('skillLoadout');
      expect(ctrl.isOpen('skillLoadout')).toBe(true);
      expect(ctrl.capturesInput('playing')).toBe(true);

      ctrl.send({ type: 'TOGGLE_SKILL_LOADOUT' });
      expect(ctrl.state).toBe('none');

      // ESCAPE dismisses
      ctrl.send({ type: 'TOGGLE_SKILL_LOADOUT', open: true });
      expect(ctrl.state).toBe('skillLoadout');
      ctrl.send({ type: 'ESCAPE' });
      expect(ctrl.state).toBe('none');

      // Mutual exclusion with inventory, localMap, worldMap, settings
      for (const other of [
        { event: { type: 'TOGGLE_INVENTORY' as const }, expected: 'inventory' as const },
        { event: { type: 'TOGGLE_LOCAL_MAP' as const }, expected: 'localMap' as const },
        { event: { type: 'TOGGLE_WORLD_MAP' as const }, expected: 'worldMap' as const },
        { event: { type: 'TOGGLE_SETTINGS' as const }, expected: 'settings' as const },
      ]) {
        ctrl.send({ type: 'TOGGLE_SKILL_LOADOUT', open: true });
        expect(ctrl.state).toBe('skillLoadout');
        ctrl.send(other.event);
        expect(ctrl.state).toBe(other.expected);
        ctrl.send({ type: 'TOGGLE_SKILL_LOADOUT' });
        expect(ctrl.state).toBe('skillLoadout');
      }

      // Leaving play dismisses gameplay-bound skillLoadout overlay
      ctrl.send({ type: 'FLOW_LEFT_PLAY' });
      expect(ctrl.state).toBe('none');
    } finally {
      ctrl.dispose();
    }
  });
});

describe('hudSync live skill loadout projection', () => {
  test('projects live getSkillLoadout(sim) immediately after assignSkillToSlot, swapSkillSlots, and slot clear', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const r = sim.world.get(Run);
      if (!r) throw new Error('missing Run trait');
      sim.world.set(Run, { ...r, level: CHASSIS_MID_STAGE_LEVEL });

      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const vp = { w: 1280, h: 720 };

      const p0 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const s0 = p0.skills;
      expect(s0).toBeDefined();

      // Unchanged frame reuses exact reference
      expect(sync.build(sim, [], rig, focus, vp, 1 / 60).skills).toBe(s0);

      // Assign two unlocked Vanguard Breacher skills directly on sim
      expect(assignSkillToSlot(sim, 0, 'pneumatic_breach')).toBe(true);
      expect(assignSkillToSlot(sim, 2, 'rebar_sweep')).toBe(true);

      const p1 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const s1 = p1.skills;
      expect(s1).not.toBe(s0);
      expect(s1 && 'slots' in s1 ? s1.slots[0]?.skillId : null).toBe('pneumatic_breach');
      expect(s1 && 'slots' in s1 ? s1.slots[2]?.skillId : null).toBe('rebar_sweep');

      // Swap slots 0 and 2 -> immediately reflected
      expect(swapSkillSlots(sim, 0, 2)).toBe(true);
      const p2 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const s2 = p2.skills;
      expect(s2).not.toBe(s1);
      expect(s2 && 'slots' in s2 ? s2.slots[0]?.skillId : null).toBe('rebar_sweep');
      expect(s2 && 'slots' in s2 ? s2.slots[2]?.skillId : null).toBe('pneumatic_breach');

      // Clear slot 0 -> immediately reflected
      expect(assignSkillToSlot(sim, 0, null)).toBe(true);
      const p3 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(p3.skills && 'slots' in p3.skills ? p3.skills.slots[0]?.skillId : 'err').toBeNull();

      // Switch chassis profile -> projects updated chassisProfileId and eligibility
      setActiveChassisProfile(sim, 'arc_technician');
      const p4 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const projected = p4.skills as {
        chassisProfileId?: string;
        eligibilityBySkillId?: Record<string, { eligible: boolean }>;
      };
      expect(projected.chassisProfileId).toBe('arc_technician');
      expect(projected.eligibilityBySkillId?.arc_discharge?.eligible).toBe(true);
    } finally {
      destroySim(sim);
    }
  });
});

describe('HUD live wiring for [K] Skill Loadout Configurator and [C] Character Sheet', () => {
  test('[K] hotkey, [K] SKILLS hotbar button, [C] hotkey, input guards, and assign/swap command dispatch work end-to-end', () => {
    const { win, body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const command = vi.fn();
    const intents: HudIntents = {
      command,
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, intents);

    try {
      store.setState({
        flow: 'playing',
        character: { level: 6, xp: 0, xpNext: 100, weaponClass: 'baton', hasWeapon: true },
        skills: {
          energy: 100,
          activeSlot: -1,
          slots: [{ skillId: 'pneumatic_breach' }, null, null, null],
        },
      });

      const hudRoot = host.querySelector('[data-testid=hud-root]');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');

      // [K] opens skillLoadout
      dispatchWindowKey(win, 'k', 'KeyK');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('skillLoadout');
      expect(hud.capturesInput()).toBe(true);
      expect(host.querySelector('[data-testid=skill-loadout-panel]')?.getAttribute('data-open')).toBe('true');

      // Assigning rebar_sweep to slot 1 dispatches assign_skill command to Sim
      host.querySelector('[data-testid=skill-loadout-slot-1]')?.click();
      host.querySelector('[data-testid=skill-card-rebar_sweep]')?.click();
      host.querySelector('[data-testid=skill-inspector-assign]')?.click();
      expect(command).toHaveBeenCalledWith({
        type: 'assign_skill',
        slot: 1,
        skillId: 'rebar_sweep',
      });

      // Swapping slot 0 and slot 1 via Shift+click dispatches swap_skill_slots command
      host.querySelector('[data-testid=skill-loadout-slot-0]')?.click();
      host.querySelector('[data-testid=skill-loadout-slot-1]')?.click({ shiftKey: true });
      expect(command).toHaveBeenCalledWith({
        type: 'swap_skill_slots',
        a: 0,
        b: 1,
      });

      // [C] switches mutually exclusively to unified Character & Gear sheet (inventory)
      dispatchWindowKey(win, 'c', 'KeyC');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('inventory');
      expect(host.querySelector('[data-testid=skill-loadout-panel]')?.getAttribute('data-open')).toBe(
        'false',
      );

      // [C] again closes inventory
      dispatchWindowKey(win, 'c', 'KeyC');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');

      // [K] SKILLS hotbar button opens skillLoadout
      const skillsBtn = host.querySelector('[data-testid=hotbar-skills-btn]');
      expect(skillsBtn).not.toBeNull();
      expect(skillsBtn?.textContent).toContain('SKILLS');
      skillsBtn?.click();
      expect(hudRoot?.getAttribute('data-overlay')).toBe('skillLoadout');

      // Escape dismisses skillLoadout
      dispatchWindowKey(win, 'Escape', 'Escape');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');

      // [K] and [C] do NOT trigger when typing inside an INPUT field
      const inputEl = new StubElement('input', doc);
      dispatchWindowKey(win, 'k', 'KeyK', { target: inputEl });
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');
      dispatchWindowKey(win, 'c', 'KeyC', { target: inputEl });
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');
    } finally {
      hud.dispose();
    }
  });
});
