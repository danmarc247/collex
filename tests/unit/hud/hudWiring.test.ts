import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { createHud, createHudStore, initialHudState } from '../../../src/game/hud';
import type { HudIntents } from '../../../src/game/hud/state';
import { createHudSync } from '../../../src/game/hudSync';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import {
  createProvingBay,
  damageProvingTarget,
  type ProvingBayState,
  selectProvingMode,
  stepProvingBay,
} from '../../../src/sim/systems/provingBay';
import { Enemy, Health, Inventory } from '../../../src/sim/traits';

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

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      const a = this.parentElement.children.indexOf(this);
      const b = this.parentElement.children.indexOf(other);
      return a < b ? 4 : 2;
    }
    return 4;
  }

  getClientRects() {
    return this.hidden ? [] : [{ width: 10, height: 10 }];
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 480, bottom: 480, width: 480, height: 480 };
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

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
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

  click(): void {
    for (const cb of [...(this.listeners.get('click') ?? [])]) cb({});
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
    head: null as unknown as StubElement,
    documentElement: null as unknown as StubElement,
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
  return { head, body, doc };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HUD wiring for StatusChips & SkillBar', () => {
  test('initialHudState provides null defaults for ailments, passives, and skills', () => {
    const init = initialHudState();
    expect(init.ailments).toBeNull();
    expect(init.passives).toBeNull();
    expect(init.skills).toBeNull();
  });

  test('hudSync syncs ailments and granted skills and reuses cached references when unchanged', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' });
    try {
      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const vp = { w: 1280, h: 720 };

      const p1 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const a1 = p1.ailments;
      const s1 = p1.skills;
      const p2 = sync.build(sim, [], rig, focus, vp, 1 / 60);

      // Zero per-frame thrashing when unchanged (note: sync.build reuses patchObj, so compare captured refs)
      expect(a1).toBeDefined();
      expect(p2.ailments).toBe(a1);
      expect(s1).toBeDefined();
      expect(p2.skills).toBe(s1);

      // Applying an ailment produces an updated snapshot reference with live burn state
      applyAilmentBuildup(sim, 'burn', 120, 'test');
      const p3 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const a3 = p3.ailments;
      expect(a3).not.toBe(a1);
      expect(a3?.burn.active).toBe(true);
      expect(a3?.burn.stacks).toBe(1);
      expect(a3?.burn.remainingSteps).toBeGreaterThan(0);

      // Stepping ticks the burn timer down -> updates again
      step(sim, noActions());
      const p4 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const a4 = p4.ailments;
      const s4 = p4.skills;
      expect(a4).not.toBe(a3);
      expect(a4?.burn.remainingSteps).toBe((a3?.burn.remainingSteps ?? 0) - 1);

      // Equipping a skill-granting item updates skills without affecting unchanged checks afterwards
      const inv = sim.world.get(Inventory);
      expect(inv).toBeDefined();
      if (inv?.equipped.weapon) {
        inv.equipped.weapon = {
          ...inv.equipped.weapon,
          id: 9999,
          name: 'Arc Test Baton',
          grantedSkills: ['arc_discharge'],
        };
      }
      const p5 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const s5 = p5.skills;
      expect(s5).not.toBe(s4);
      expect(s5 && 'slots' in s5 ? s5.slots[0]?.skillId : null).toBe('arc_discharge');

      const p6 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(p6.skills).toBe(s5);
    } finally {
      destroySim(sim);
    }
  });

  test('createHud mounts status-chips in zone-bl above bars and skill-bar in zone-bc above hotbar, updates live, and disposes cleanly', () => {
    const { head, body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const activateSkill = vi.fn();
    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
      activateSkill,
    };

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, intents);

    try {
      const zoneBl = host.querySelector('.zone-bl');
      expect(zoneBl).not.toBeNull();
      expect(zoneBl?.children[0]?.getAttribute('data-testid')).toBe('status-chips');
      expect(zoneBl?.children[1]?.classList.contains('bars')).toBe(true);

      const zoneBc = host.querySelector('.zone-bc');
      expect(zoneBc).not.toBeNull();
      const actionDockIdx =
        zoneBc?.children.findIndex((c) => c.getAttribute('data-testid') === 'action-dock') ?? -1;
      expect(actionDockIdx).toBeGreaterThanOrEqual(0);

      // Activate play with burn ailment + equipped skill
      store.setState({
        flow: 'playing',
        energy: 50,
        ailments: {
          burn: {
            active: true,
            buildup: 0,
            threshold: 100,
            stacks: 2,
            remainingSteps: 120,
            immunitySteps: 0,
          },
          poison: {
            active: false,
            buildup: 0,
            threshold: 100,
            stacks: 0,
            remainingSteps: 0,
            immunitySteps: 0,
          },
          shock: {
            active: false,
            buildup: 0,
            threshold: 100,
            stacks: 0,
            remainingSteps: 0,
            immunitySteps: 0,
          },
        },
        skills: {
          energy: 50,
          slots: [
            {
              skillId: 'arc_discharge',
              sourceItemId: 501,
              sourceItemName: 'Arc-Baton',
              charges: 1,
              maxCharges: 1,
              cooldownSteps: 0,
            },
            null,
            null,
            null,
          ],
        },
      });

      const burnChip = host.querySelector('[data-testid=ailment-chip-burn]');
      expect(burnChip?.getAttribute('data-active')).toBe('true');
      expect(burnChip?.getAttribute('data-stacks')).toBe('2');
      expect(host.querySelector('[data-testid=ailment-chip-burn-stacks]')?.textContent).toBe('×2');
      expect(host.querySelector('[data-testid=ailment-chip-burn-timer]')?.textContent).toBe('2.0s');

      const skillSlot0 = host.querySelector('[data-testid=skill-slot-0]');
      expect(skillSlot0?.getAttribute('data-skill-id')).toBe('arc_discharge');
      expect(host.querySelector('[data-testid=skill-name-0]')?.textContent).toBe('ARC');
      expect(skillSlot0?.getAttribute('title')).toContain('Arc Discharge');
      skillSlot0?.click();
      expect(activateSkill).toHaveBeenCalledWith(0);
    } finally {
      hud.dispose();
    }

    expect(host.querySelector('[data-testid=status-chips]')).toBeNull();
    expect(host.querySelector('[data-testid=skill-bar]')).toBeNull();
    expect(head.querySelectorAll('[data-testid=skill-bar-style]')).toHaveLength(0);
  });
});

describe('HUD wiring for BossHud & SectorClearanceHud', () => {
  test('initialHudState provides null defaults for boss and sectorClearance', () => {
    const init = initialHudState();
    expect(init.boss).toBeNull();
    expect(init.sectorClearance).toBeNull();
  });

  test('hudSync returns null in hub and syncs live sectorClearance and active boss HP/stagger in sectors with zero thrash', () => {
    const hubSim = createSim({ seed: 7, scene: 'hub' });
    try {
      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const focus = { x: hubSim.level.start.x, z: hubSim.level.start.z };
      const vp = { w: 1280, h: 720 };

      const hubPatch = sync.build(hubSim, [], rig, focus, vp, 1 / 60);
      expect(hubPatch.boss).toBeNull();
      expect(hubPatch.sectorClearance).toBeNull();
    } finally {
      destroySim(hubSim);
    }

    const sim = createSim({ seed: 7, scene: 'foundry' });
    try {
      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const vp = { w: 1280, h: 720 };

      const p1 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const sc1 = p1.sectorClearance;
      expect(sc1).not.toBeNull();
      expect(sc1?.initialHostiles).toBeGreaterThan(0);
      expect(sc1?.remainingHostiles).toBe(sc1?.initialHostiles);
      expect(sc1?.clearancePct).toBe(0);
      // Foundry boss starts asleep, so boss HUD stays null until engaged
      expect(p1.boss).toBeNull();

      // Unchanged frame reuses exact cached object reference (zero thrash)
      const p2 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(p2.sectorClearance).toBe(sc1);
      expect(p2.boss).toBeNull();

      // Defeat one non-boss enemy -> remainingHostiles decrements and clearancePct updates
      const nonBoss = sim.world.query(Enemy, Health).find((e) => e.get(Enemy)?.kind !== 'understudy');
      expect(nonBoss).toBeDefined();
      if (nonBoss) {
        const h = nonBoss.get(Health);
        if (h) nonBoss.set(Health, { hp: 0, max: h.max });
      }
      const p3 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const sc3 = p3.sectorClearance;
      expect(sc3).not.toBe(sc1);
      expect(sc3?.remainingHostiles).toBe((sc1?.remainingHostiles ?? 0) - 1);
      expect(sc3?.clearancePct).toBeGreaterThan(0);

      // Wake and damage/stagger the understudy boss -> boss HUD populates & sectorClearance yields
      const bossEnt = sim.world.query(Enemy, Health).find((e) => e.get(Enemy)?.kind === 'understudy');
      expect(bossEnt).toBeDefined();
      if (bossEnt) {
        const E = bossEnt.get(Enemy);
        const h = bossEnt.get(Health);
        if (E && h) {
          bossEnt.set(Enemy, { ...E, awake: true, stagger: 42 });
          bossEnt.set(Health, { hp: Math.round(h.max * 0.5), max: h.max });
        }
      }
      const p4 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      const b4 = p4.boss;
      expect(b4).not.toBeNull();
      expect(b4 && 'hp' in b4 ? b4.phase : 0).toBe(2);
      expect(b4 && 'staggerGauge' in b4 ? b4.staggerGauge : 0).toBe(42);
      expect(p4.sectorClearance?.bossState).toBe('boss_active');

      // Unchanged boss frame reuses exact cached BossHudState reference
      const p5 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(p5.boss).toBe(b4);
      expect(p5.sectorClearance).toBe(p4.sectorClearance);

      // Defeat the boss -> boss returns to null cleanly
      if (bossEnt) {
        const h = bossEnt.get(Health);
        if (h) bossEnt.set(Health, { hp: 0, max: h.max });
      }
      const p6 = sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(p6.boss).toBeNull();
      expect(p6.sectorClearance?.bossState).not.toBe('boss_active');
    } finally {
      destroySim(sim);
    }
  });

  test('createHud mounts sector-clearance-hud and boss-hud inside zone-tc, updates live, and disposes cleanly', () => {
    const { head, body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, intents);

    try {
      const zoneTc = host.querySelector('.zone-tc');
      expect(zoneTc).not.toBeNull();
      expect(zoneTc?.querySelector('[data-testid=sector-clearance-hud]')).not.toBeNull();
      expect(zoneTc?.querySelector('[data-testid=boss-hud]')).not.toBeNull();

      store.setState({
        flow: 'playing',
        scene: 'tenement',
        sectorClearance: {
          hudMode: 'clearance',
          clearanceLabel: 'CLEARANCE 50%',
          clearancePct: 50,
          initialHostiles: 10,
          defeatedHostiles: 5,
          remainingHostiles: 5,
          stragglerPingsActive: true,
          stragglerPings: [{ id: 1, x: 2, z: 3 }],
          bossState: 'dormant',
          bossSummonTelegraph: 0,
          telegraphAlert: null,
          telegraphBeacon: null,
          bossSpawnTile: null,
          exitGateUnlocked: false,
          guaranteedBossLootAwarded: false,
        },
      });

      const scEl = host.querySelector('[data-testid=sector-clearance-hud]');
      const bossEl = host.querySelector('[data-testid=boss-hud]');
      expect(scEl?.hidden).toBe(false);
      expect(host.querySelector('[data-testid=sector-clearance-label]')?.textContent).toBe('CLEARANCE 50%');
      expect(bossEl?.hidden).toBe(true);

      // Boss active yields clearance HUD and reveals boss banner
      store.setState({
        sectorClearance: {
          hudMode: 'boss_banner',
          clearanceLabel: 'CLEARANCE 100%',
          clearancePct: 100,
          initialHostiles: 10,
          defeatedHostiles: 10,
          remainingHostiles: 0,
          stragglerPingsActive: false,
          stragglerPings: [],
          bossState: 'boss_active',
          bossSummonTelegraph: 0,
          telegraphAlert: null,
          telegraphBeacon: null,
          bossSpawnTile: null,
          exitGateUnlocked: false,
          guaranteedBossLootAwarded: false,
        },
        boss: {
          id: 'vulc9_slag_construct',
          name: 'VULC-9 SLAG CONSTRUCT',
          active: true,
          defeated: false,
          gateLocked: true,
          hp: 650,
          maxHp: 1000,
          phase: 2,
          status: 'active',
          remainingIntroSteps: 0,
          staggerGauge: 60,
          staggered: false,
          remainingStaggerSteps: 0,
          vulnerabilityMultiplier: 1,
          enraged: false,
          hazardZonesActive: false,
          hazardZones: [],
          currentTelegraph: null,
        },
      });

      expect(scEl?.hidden).toBe(true);
      expect(bossEl?.hidden).toBe(false);
      expect(host.querySelector('[data-testid=boss-hud-hp-value]')?.textContent).toBe('650 / 1000');
      expect(host.querySelector('[data-testid=boss-hud-stagger-value]')?.textContent).toBe('60 / 100');
    } finally {
      hud.dispose();
    }

    expect(host.querySelector('[data-testid=sector-clearance-hud]')).toBeNull();
    expect(host.querySelector('[data-testid=boss-hud]')).toBeNull();
    expect(head.querySelectorAll('[data-testid=boss-hud-style]')).toHaveLength(0);
    expect(head.querySelectorAll('[data-testid=sector-clearance-hud-style]')).toHaveLength(0);
  });
});

describe('HUD wiring for ProvingReadout', () => {
  test('initialHudState defaults proving to null', () => {
    const init = initialHudState();
    expect(init.proving).toBeNull();
  });

  test('hudSync exposes proving in hub only while inside Proving Bay, reuses unchanged refs, and returns null in combat sectors', () => {
    const hubSim = createSim({ seed: 7, scene: 'hub' });
    try {
      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const focus = { x: hubSim.level.start.x, z: hubSim.level.start.z };
      const vp = { w: 1280, h: 720 };

      // No provingBay attached -> null
      expect(sync.build(hubSim, [], rig, focus, vp, 1 / 60).proving).toBeNull();

      // Attach provingBay while player is outside bay bounds -> null
      const bay = createProvingBay({ seed: 7, initialMode: 'single_standin' });
      (hubSim as unknown as { provingBay?: ProvingBayState }).provingBay = bay;
      stepProvingBay(bay, { player: { x: bay.bounds.minX - 5, z: bay.center.z } });
      expect(
        sync.build(hubSim, [], rig, { x: bay.bounds.minX - 5, z: bay.center.z }, vp, 1 / 60).proving,
      ).toBeNull();

      // Step inside bay -> active readout state exposed
      stepProvingBay(bay, { player: { x: bay.center.x, z: bay.center.z } });
      const p1 = sync.build(hubSim, [], rig, { x: bay.center.x, z: bay.center.z }, vp, 1 / 60);
      const prov1 = p1.proving ?? null;
      expect(prov1).not.toBeNull();
      expect(prov1?.mode).toBe('single_standin');
      const tel1 = prov1 && 'telemetry' in prov1 ? prov1.telemetry : prov1;
      expect(tel1?.totalHits).toBe(0);

      // Idle frame inside bay with no damage samples or active ailments reuses exact reference
      stepProvingBay(bay, { player: { x: bay.center.x, z: bay.center.z } });
      const p2 = sync.build(hubSim, [], rig, { x: bay.center.x, z: bay.center.z }, vp, 1 / 60);
      expect(p2.proving).toBe(prov1);

      // Deal a hit and switch mode -> updates cleanly
      const targetId = bay.targets[0]?.id ?? 'proving-single_standin-0';
      damageProvingTarget(bay, targetId, { amount: 120, crit: true, critMult: 2, ailments: { burn: 100 } });
      const p3 = sync.build(hubSim, [], rig, { x: bay.center.x, z: bay.center.z }, vp, 1 / 60);
      const prov3 = p3.proving ?? null;
      expect(prov3).not.toBe(prov1);
      const tel3 = prov3 && 'telemetry' in prov3 ? prov3.telemetry : prov3;
      expect(tel3?.totalHits).toBe(1);
      expect(tel3?.peakCrit).toBe(240);
      expect(tel3?.activeAilments).toContain('burn');

      selectProvingMode(bay, 'armored_elite');
      const p4 = sync.build(hubSim, [], rig, { x: bay.center.x, z: bay.center.z }, vp, 1 / 60);
      expect(p4.proving?.mode).toBe('armored_elite');

      // Step back outside bay -> returns to null
      stepProvingBay(bay, { player: { x: bay.bounds.minX - 4, z: bay.center.z } });
      const p5 = sync.build(hubSim, [], rig, { x: bay.bounds.minX - 4, z: bay.center.z }, vp, 1 / 60);
      expect(p5.proving).toBeNull();
    } finally {
      destroySim(hubSim);
    }

    // Combat sectors always keep proving null even if a provingBay reference exists
    const sectorSim = createSim({ seed: 7, scene: 'tenement' });
    try {
      const rig = createCameraRig(1);
      const sync = createHudSync(new THREE.Vector3());
      const bay = createProvingBay({ seed: 7 });
      stepProvingBay(bay, { player: { x: bay.center.x, z: bay.center.z } });
      (sectorSim as unknown as { provingBay?: ProvingBayState }).provingBay = bay;
      const sectorPatch = sync.build(
        sectorSim,
        [],
        rig,
        { x: bay.center.x, z: bay.center.z },
        { w: 1280, h: 720 },
        1 / 60,
      );
      expect(sectorPatch.proving).toBeNull();
    } finally {
      destroySim(sectorSim);
    }
  });

  test('createHud mounts proving-readout inside zone-tr clear of minimap, toggles visibility with proving state, and disposes cleanly', () => {
    const { body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, intents);

    try {
      const zoneTr = host.querySelector('.zone-tr');
      expect(zoneTr).not.toBeNull();
      const readoutEl = zoneTr?.querySelector('[data-testid=proving-readout]') ?? null;
      expect(readoutEl).not.toBeNull();
      expect(readoutEl?.hidden).toBe(true);
      expect(readoutEl?.style.getPropertyValue('position')).toBe('static');

      const bay = createProvingBay({ seed: 5, initialMode: 'three_pack_cluster' });
      const targetId = bay.targets[0]?.id ?? 'proving-three_pack_cluster-0';
      damageProvingTarget(bay, targetId, { amount: 100, crit: true, critMult: 1.5 });
      const tel = {
        rollingDps: 30,
        windowDamage: 150,
        peakCrit: 150,
        totalHits: 1,
        totalCritHits: 1,
        totalDamage: 150,
        activeAilments: ['shock'] as const,
        ailmentBuildup: { stagger: 0, shock: 0, burn: 0, corrosive: 0, cryo: 0 },
        ailmentProcs: { stagger: 0, shock: 1, burn: 0, corrosive: 0, cryo: 0 },
        totalAilmentProcs: 1,
        mode: 'three_pack_cluster' as const,
      };

      store.setState({ flow: 'playing', scene: 'hub', proving: tel });
      expect(readoutEl?.hidden).toBe(false);
      expect(readoutEl?.getAttribute('data-visible')).toBe('true');
      expect(host.querySelector('[data-testid=proving-preset]')?.textContent).toBe('3-PACK CLUSTER');
      expect(host.querySelector('[data-testid=proving-rolling-dps]')?.textContent).toBe('30.0');
      expect(host.querySelector('[data-testid=proving-peak-crit]')?.textContent).toBe('150');

      store.setState({ proving: null });
      expect(readoutEl?.hidden).toBe(true);
      expect(readoutEl?.getAttribute('data-visible')).toBe('false');
    } finally {
      hud.dispose();
    }

    expect(host.querySelector('[data-testid=proving-readout]')).toBeNull();
  });
});

describe('HUD keyboard shortcuts in ?test=1 mode', () => {
  test('pressing KeyI toggles inventory overlay in ?test=1 mode when playing and ignores form fields', () => {
    const { body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, intents);

    const dispatchKeyI = (target: unknown = body) => {
      const ev = Object.assign(new Event('keydown', { cancelable: true }), {
        key: 'i',
        code: 'KeyI',
        repeat: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      });
      Object.defineProperty(ev, 'target', { value: target });
      window.dispatchEvent(ev);
      return ev;
    };

    try {
      const hudRoot = host.querySelector('[data-testid=hud-root]');
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');

      // Title flow: pressing I does not open inventory
      dispatchKeyI();
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');

      // Playing flow: pressing I opens inventory even in ?test=1 mode
      store.setState({ flow: 'playing', scene: 'hub' });
      const openEv = dispatchKeyI();
      expect(openEv.defaultPrevented).toBe(true);
      expect(hudRoot?.getAttribute('data-overlay')).toBe('inventory');

      // Typing inside an input field does not toggle inventory
      const input = new StubElement('input', doc);
      const fieldEv = dispatchKeyI(input);
      expect(fieldEv.defaultPrevented).toBe(false);
      expect(hudRoot?.getAttribute('data-overlay')).toBe('inventory');

      // Pressing I again closes inventory
      const closeEv = dispatchKeyI();
      expect(closeEv.defaultPrevented).toBe(true);
      expect(hudRoot?.getAttribute('data-overlay')).toBe('none');
    } finally {
      hud.dispose();
    }
  });
});
