/**
 * Regression guards for Wave 2B:
 * - Zero per-frame `JSON.stringify` in `sector1Gate`, `campaignProgress`, `outpostGate`,
 *   `outpostServices`, and `hud/stations/index.ts`.
 * - Zero per-frame `Object.freeze` churn in `provingDisplay` and `TerminalInteractionController`.
 * - Referential caching in `prologueProgress`, `createSkillsFeed`, `readDescent`, and `createLevelUpFeed`.
 */
import gsap from 'gsap';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { readDescent } from '../../../src/game/combatHudFeed';
import { createCampaignFeed } from '../../../src/game/contracts/campaignProgress';
import type { FinaleFacts, Narrator } from '../../../src/game/contracts/narrator';
import {
  buildOutpostGateState,
  createOutpostGateFeed,
  finaleStory,
  sameOutpostGate,
} from '../../../src/game/contracts/outpostGate';
import { createOutpostServicesFeed } from '../../../src/game/contracts/outpostServices';
import { buildOutpost2ServiceSnapshot } from '../../../src/game/contracts/outpostSnapshots';
import { buildSector1GateState, sameSector1Gate } from '../../../src/game/contracts/sector1Gate';
import { initialHudState } from '../../../src/game/hud/index';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { createStationPanel } from '../../../src/game/hud/stations';
import { createUi } from '../../../src/game/hud/ui';
import { createLevelUpFeed } from '../../../src/game/hudSync/levelUp';
import { prologueProgress } from '../../../src/game/hudSync/place';
import { createSkillsFeed } from '../../../src/game/hudSync/skills';
import { createProvingDisplay } from '../../../src/game/view/actors/provingDisplay';
import { PROVING_DUMMY_SHADOW_RANGE_M } from '../../../src/game/view/actors/provingDummies';
import { OUTPOST_04_TERMINAL_PLACEMENT, TerminalInteractionController } from '../../../src/game/worldUi';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { createPrologueState, markZoneCleared } from '../../../src/sim/systems';
import {
  advancePrologueEvent,
  ensureSector1State,
  setSector1Progress,
} from '../../../src/sim/systems/flowState';
import { deploySector1Zone } from '../../../src/sim/systems/flowZone';
import { noActions } from '../../../src/sim/world/actions';
import { Inventory, Player, Position, Run } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';

const sims: SimInternal[] = [];
function makeSim(opts: Parameters<typeof createSim>[0]): SimInternal {
  const sim = createSim(opts) as SimInternal;
  sims.push(sim);
  return sim;
}

afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

class MiniEl {
  tagName: string;
  nodeName: string;
  nodeType = 1;
  hidden = false;
  disabled = false;
  isConnected = true;
  tabIndex = -1;
  children: MiniEl[] = [];
  parentElement: MiniEl | null = null;
  parentNode: MiniEl | null = null;
  private text = '';
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  classList = { add() {}, remove() {}, contains: () => false, toggle: () => false };
  dataset: Record<string, string> = {};
  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => void this.styles.set(k, v),
    removeProperty: (k: string) => void this.styles.delete(k),
  };
  constructor(tag: string) {
    this.tagName = this.nodeName = tag.toUpperCase();
  }
  get firstChild(): MiniEl | null {
    return this.children[0] ?? null;
  }
  get textContent(): string {
    return this.children.length ? this.text + this.children.map((c) => c.textContent).join('') : this.text;
  }
  set textContent(v: string) {
    this.children = [];
    this.text = String(v ?? '');
  }
  setAttribute(k: string, v: string) {
    this.attrs.set(k, String(v));
    if (k === 'hidden') this.hidden = true;
    if (k === 'disabled') this.disabled = true;
  }
  getAttribute = (k: string) => this.attrs.get(k) ?? null;
  removeAttribute(k: string) {
    this.attrs.delete(k);
    if (k === 'hidden') this.hidden = false;
    if (k === 'disabled') this.disabled = false;
  }
  appendChild<T extends MiniEl>(c: T): T {
    if (c.parentElement) c.remove();
    c.parentElement = c.parentNode = this;
    this.children.push(c);
    return c;
  }
  insertBefore<T extends MiniEl>(c: T, ref: MiniEl | null): T {
    const idx = ref ? this.children.indexOf(ref) : -1;
    if (idx < 0) return this.appendChild(c);
    if (c.parentElement) c.remove();
    c.parentElement = c.parentNode = this;
    this.children.splice(idx, 0, c);
    return c;
  }
  removeChild<T extends MiniEl>(c: T): T {
    const idx = this.children.indexOf(c);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      c.parentElement = c.parentNode = null;
    }
    return c;
  }
  append(...nodes: (MiniEl | string)[]) {
    for (const n of nodes) {
      if (typeof n === 'string') this.text += n;
      else this.appendChild(n);
    }
  }
  remove = () => void this.parentElement?.removeChild(this);
  contains = (t: unknown): boolean => t === this || this.children.some((c) => c.contains(t));
  closest = () => null;
  focus() {}
  addEventListener() {}
  removeEventListener() {}
  querySelectorAll = (): MiniEl[] => [];
}

function installMiniDom(): void {
  const body = new MiniEl('body');
  vi.stubGlobal('document', {
    body,
    activeElement: body,
    createElement: (tag: string) => new MiniEl(tag),
    createElementNS: (_ns: string, tag: string) => new MiniEl(tag),
  });
  vi.stubGlobal('window', {
    location: { search: '' },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('HTMLElement', MiniEl);
  vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});
  vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as unknown as gsap.core.Tween);
  vi.spyOn(gsap, 'to').mockImplementation(() => ({}) as unknown as gsap.core.Tween);
}

const makeNarrator = (knowledge: number): Narrator =>
  ({
    finaleFacts: (): FinaleFacts => ({
      chapter15Told: true,
      knowledge,
      chapter16Told: false,
      sovereignRisen: false,
      endingReached: false,
    }),
    conversation: () => null,
  }) as unknown as Narrator;

describe('Outpost & Station zero JSON.stringify guarantees', () => {
  test('sector1Gate, campaignProgress, outpostGate, outpostServices never call JSON.stringify', () => {
    const sim0 = makeSim({ seed: 7, scene: 'hub', depth: 0, skipPrologue: true });
    const sim4 = makeSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });
    const sim2 = makeSim({ seed: 7, scene: 'hub', depth: 2, skipPrologue: true });

    const stringifySpy = vi.spyOn(JSON, 'stringify');

    // 1. sector1Gate + campaignProgress in Outpost-04
    const campaignFeed = createCampaignFeed();
    const first = campaignFeed.read(sim0);
    const camp0 = first.campaign;
    const gate0 = first.sector1Gate;
    expect(gate0).not.toBeNull();

    for (let i = 0; i < 10; i++) {
      const next = campaignFeed.read(sim0);
      expect(next.campaign).toBe(camp0);
      expect(next.sector1Gate).toBe(gate0);
    }
    expect(sameSector1Gate(gate0, buildSector1GateState(sim0))).toBe(true);

    // State transition updates references without JSON.stringify
    const s1 = ensureSector1State(sim0);
    setSector1Progress(
      sim0,
      s1,
      markZoneCleared(s1.progress, 'corroded_noir', { tick: 60, mapEmptied: true, bossDefeated: true }).state,
    );
    const afterClear = campaignFeed.read(sim0);
    expect(afterClear.campaign).not.toBe(camp0);
    expect(afterClear.sector1Gate).not.toBe(gate0);
    expect(sameSector1Gate(gate0, afterClear.sector1Gate)).toBe(false);

    // 2. outpostGate in Outpost V
    let knowledge = 80;
    const gateFeed = createOutpostGateFeed(() => makeNarrator(knowledge));
    const og0 = gateFeed(sim4);
    expect(og0).not.toBeNull();
    for (let i = 0; i < 10; i++) {
      expect(gateFeed(sim4)).toBe(og0);
    }
    expect(
      sameOutpostGate(
        og0,
        buildOutpostGateState(sim4, () => finaleStory(makeNarrator(80))),
      ),
    ).toBe(true);
    knowledge = 85;
    const og1 = gateFeed(sim4);
    expect(og1).not.toBe(og0);
    expect(sameOutpostGate(og0, og1)).toBe(false);

    // 3. outpostServices in Outpost III
    const servicesFeed = createOutpostServicesFeed();
    const svc0 = servicesFeed(sim2);
    expect(svc0).not.toBeNull();
    for (let i = 0; i < 10; i++) {
      expect(servicesFeed(sim2)).toBe(svc0);
    }
    // Mutating outpostServices in place invalidates cache without JSON.stringify
    sim2.outpostServices?.hubs.hub_gallery.purchasedOfferIndices.push(0);
    const svc1 = servicesFeed(sim2);
    expect(svc1).not.toBe(svc0);
    expect(svc1?.offers[0]?.sold).toBe(true);

    expect(stringifySpy).not.toHaveBeenCalled();
  });

  test('stations/index.ts signature uses WeakMap refId with zero JSON.stringify across open frames', () => {
    installMiniDom();

    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };
    const panel = createStationPanel(createUi(intents), intents);

    const sim0 = makeSim({ seed: 7, scene: 'hub', depth: 0, skipPrologue: true });
    const sim1 = makeSim({ seed: 7, scene: 'hub', depth: 1, skipPrologue: true });
    const sim4 = makeSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });

    const s1Gate = buildSector1GateState(sim0);
    const o4Gate = buildOutpostGateState(sim4, () => finaleStory(makeNarrator(90)));
    const o2 = buildOutpost2ServiceSnapshot(sim1);

    const stringifySpy = vi.spyOn(JSON, 'stringify');

    // Steady-state Outpost-04 Gate panel
    const gateState: HudState = {
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      depth: 0,
      openStation: 'gate',
      sector1Gate: s1Gate,
    };
    panel.update(gateState);
    const childRefAfterFirst = panel.dialog.body.children[0];
    for (let i = 0; i < 10; i++) {
      panel.update(gateState);
    }
    expect(panel.dialog.body.children[0]).toBe(childRefAfterFirst);

    // Replacing sector1Gate ref rebuilds cleanly
    panel.update({ ...gateState, sector1Gate: { ...s1Gate, outpost2Open: true } });
    expect(panel.dialog.body.children[0]).not.toBe(childRefAfterFirst);

    // Steady-state Outpost V Gate panel
    const o4State: HudState = {
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      depth: 4,
      openStation: 'gate',
      outpostGate: o4Gate,
    };
    panel.update(o4State);
    const o4Child = panel.dialog.body.children[0];
    for (let i = 0; i < 5; i++) panel.update(o4State);
    expect(panel.dialog.body.children[0]).toBe(o4Child);

    // Steady-state Outpost II Merchant panel with consumableInventory
    const o2State: HudState = {
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      depth: 1,
      openStation: 'merchant',
      outpost2: o2,
    };
    panel.update(o2State);
    const o2Child = panel.dialog.body.children[0];
    for (let i = 0; i < 5; i++) panel.update(o2State);
    expect(panel.dialog.body.children[0]).toBe(o2Child);

    if (o2) {
      panel.update({
        ...o2State,
        outpost2: { ...o2, consumableInventory: { sodium_coolant_vial: 2 } },
      });
      expect(panel.dialog.body.children[0]).not.toBe(o2Child);
    }

    expect(stringifySpy).not.toHaveBeenCalled();
  });
});

describe('Hub views zero per-frame Object.freeze churn', () => {
  test('provingDisplay skips snapshotProvingBay when unchanged and updates shadows when focus moves > 0.5m', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', depth: 0, skipPrologue: true });
    const group = new THREE.Group();
    const display = createProvingDisplay(group);
    try {
      const target = sim.provingBay?.targets[0];
      expect(target).toBeDefined();
      const nearFocus = { x: target?.x ?? 0, z: target?.z ?? 0 };
      display.sync(sim, nearFocus);
      expect(display.visibleCount()).toBeGreaterThanOrEqual(1);

      const freezeSpy = vi.spyOn(Object, 'freeze');
      // Steady-state frames & small focus jitter (<= 0.5m): zero Object.freeze
      for (let i = 0; i < 10; i++) {
        display.sync(sim, { x: nearFocus.x + 0.1, z: nearFocus.z + 0.1 });
      }
      expect(freezeSpy).not.toHaveBeenCalled();

      // Moving focus > 0.5m far away updates shadow culling without re-snapshotting (zero Object.freeze)
      const farFocus = { x: nearFocus.x + PROVING_DUMMY_SHADOW_RANGE_M + 5, z: nearFocus.z };
      display.sync(sim, farFocus);
      expect(freezeSpy).not.toHaveBeenCalled();
      const bodyMesh = group.getObjectByName('dummy_0_standard_body') as THREE.Mesh | undefined;
      expect(bodyMesh?.castShadow).toBe(false);

      // Moving back near restores shadow casting without Object.freeze
      display.sync(sim, nearFocus);
      expect(freezeSpy).not.toHaveBeenCalled();
      expect(bodyMesh?.castShadow).toBe(true);

      // Mutating target hitFlashSteps invalidates cache and refreshes snapshot
      if (target) target.hitFlashSteps = 6;
      display.sync(sim, nearFocus);
      expect(freezeSpy).toHaveBeenCalled();
    } finally {
      display.dispose();
    }
  });

  test('TerminalInteractionController skips buildTerminalReadModel when far or when raw sim inputs are unchanged', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', depth: 0, skipPrologue: true });
    const ctrl = new TerminalInteractionController(sim);
    try {
      const player = sim.world.queryFirst(Player, Position);
      // Far away (!inProximity && !isCaptured)
      player?.set(Position, {
        x: OUTPOST_04_TERMINAL_PLACEMENT.x + 12,
        z: OUTPOST_04_TERMINAL_PLACEMENT.z,
      });
      ctrl.update(sim, { timeSec: 0, reducedMotion: false, overlayOpen: false });

      const freezeSpy = vi.spyOn(Object, 'freeze');
      // Steady-state frames far from terminal: zero Object.freeze
      for (let i = 1; i <= 10; i++) {
        ctrl.update(sim, { timeSec: i * 0.016, reducedMotion: false, overlayOpen: false });
      }
      expect(freezeSpy).not.toHaveBeenCalled();

      // Even if scrip changes while far away, do not rebuild TerminalReadModel
      const inv = sim.world.get(Inventory);
      const scripBefore = ctrl.getSnapshot().readModel.scrip;
      const revBefore = ctrl.getSnapshot().revision;
      if (inv) inv.currencies.scrip += 50;
      ctrl.update(sim, { timeSec: 0.18, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().readModel.scrip).toBe(scripBefore);
      expect(ctrl.getSnapshot().revision).toBe(revBefore);

      // Stepping into proximity catches the pending scrip change once
      player?.set(Position, {
        x: OUTPOST_04_TERMINAL_PLACEMENT.x,
        z: OUTPOST_04_TERMINAL_PLACEMENT.z + 1.5,
      });
      ctrl.update(sim, { timeSec: 0.2, reducedMotion: false, overlayOpen: false });
      expect(ctrl.isInProximity()).toBe(true);
      expect(ctrl.getSnapshot().readModel.scrip).toBe(scripBefore + 50);

      // Subsequent unchanged frames in proximity / active trigger zero Object.freeze
      freezeSpy.mockClear();
      for (let i = 0; i < 10; i++) {
        ctrl.update(sim, { timeSec: 0.3 + i * 0.016, reducedMotion: false, overlayOpen: false });
      }
      expect(freezeSpy).not.toHaveBeenCalled();

      // Changing friction while in proximity updates readModel
      const r = sim.world.get(Run);
      if (r) sim.world.set(Run, { ...r, friction: 42 });
      ctrl.update(sim, { timeSec: 0.5, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().readModel.entropy).toBe(42);
    } finally {
      ctrl.dispose();
    }
  });
});

describe('hudSync referential caching & zero-alloc steady state', () => {
  test('prologueProgress returns identical reference when all 11 fields match and updates on change', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: false });
    sim.prologue = createPrologueState({ skipPrologue: false });

    const p0 = prologueProgress(sim);
    expect(p0).not.toBeNull();
    expect(prologueProgress(sim)).toBe(p0);
    expect(prologueProgress(sim)).toBe(p0);

    // Advancing distance returns a new object with updated scalar
    advancePrologueEvent(sim, { type: 'move', distanceMeters: 2 });
    const p1 = prologueProgress(sim);
    expect(p1).not.toBe(p0);
    expect(p1?.distanceMovedMeters).toBe(2);
    expect(prologueProgress(sim)).toBe(p1);

    // Completing prologue returns null
    sim.prologue = createPrologueState({ skipPrologue: true });
    expect(prologueProgress(sim)).toBeNull();
  });

  test('skills.ts returns identical SkillBarViewModel reference during fractional energy regen within same integer', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');
    const feed = createSkillsFeed();

    const s0 = feed.read(sim, inv.equipped, 17.0, 5, 'vanguard_breacher');
    expect(s0).not.toBeNull();
    expect(s0?.energy).toBe(17);

    // Continuous 1/60s fractional energy regen staying in [17, 18) keeps exact same reference
    expect(feed.read(sim, inv.equipped, 17.266, 5, 'vanguard_breacher')).toBe(s0);
    expect(feed.read(sim, inv.equipped, 17.533, 5, 'vanguard_breacher')).toBe(s0);
    expect(feed.read(sim, inv.equipped, 17.999, 5, 'vanguard_breacher')).toBe(s0);

    // Crossing integer threshold 18 rebuilds with energy === 18 (affordability boundary)
    const s1 = feed.read(sim, inv.equipped, 18.0, 5, 'vanguard_breacher');
    expect(s1).not.toBe(s0);
    expect(s1?.energy).toBe(18);
    expect(feed.read(sim, inv.equipped, 18.4, 5, 'vanguard_breacher')).toBe(s1);
  });

  test('combatHudFeed readDescent caches DescentFeed reference across unchanged frames', () => {
    const sim = makeSim({ seed: 7, scene: 'hub', skipPrologue: true });
    // Outside a zone: returns shared empty feed reference
    const emptyA = readDescent(sim, false);
    const emptyB = readDescent(sim, false);
    expect(emptyB).toBe(emptyA);
    expect(emptyA.sig).toBe('');
    expect(emptyA.floorDescent()).toBeUndefined();

    // Inside a Sector 1 zone: steady state keeps exact reference
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    const d0 = readDescent(sim, false);
    expect(d0.sig).not.toBe('');
    expect(readDescent(sim, false)).toBe(d0);
    const snap0 = d0.floorDescent();
    expect(d0.floorDescent()).toBe(snap0);

    // Stepping without clearance change preserves DescentFeed identity
    step(sim, noActions());
    expect(readDescent(sim, false)).toBe(d0);
  });

  test('createLevelUpFeed reuses its scratch LevelUpView wrapper object across frames', () => {
    const feed = createLevelUpFeed();
    const token = {};
    const a = feed.read(token, [], 1 / 60);
    const b = feed.read(token, [], 1 / 60);
    expect(b).toBe(a);
    expect(b.line).toBeNull();
    expect(b.unlocks).toBe(a.unlocks);
  });
});
