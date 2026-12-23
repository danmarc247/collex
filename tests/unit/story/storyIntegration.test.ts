import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { createCameraRig } from '../../../src/game/camera';
import { COLLAPSE, createCollapseController } from '../../../src/game/collapse';
import { BARK_LIFETIME_MS, createBarks } from '../../../src/game/hud/barks';
import { createCollapseOverlay } from '../../../src/game/hud/collapse';
import { createConversation } from '../../../src/game/hud/conversation';
import { createDecayFx } from '../../../src/game/hud/effects';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../../src/game/hud/state';
import { DECAY_LEAK, DECAY_SLIP, labelsFor } from '../../../src/game/hud/strings';
import { createUi } from '../../../src/game/hud/ui';
import { createHudSync, HUD_SYNC } from '../../../src/game/hudSync';
import { loadModules } from '../../../src/game/registry';
import { createStoryDirector, type StoryLine } from '../../../src/game/story';
import { runStorySample } from '../../../src/game/story/index';
import { createNarrator, STORY_DECAY, type StoryNarrator } from '../../../src/game/story/narrator';
import type { SceneId } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/events';
import type { Sim } from '../../../src/sim/sim';
import { Clock, Run } from '../../../src/sim/traits';

const COMPILED_STORY_PATH = resolve('public/story/collex.json');
const compiledStoryText = readFileSync(COMPILED_STORY_PATH, 'utf8');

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
  private listeners = new Map<string, Array<(e: unknown) => void>>();
  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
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
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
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

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.textContent = '';
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn({ type: 'click', target: this });
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector.startsWith('.') && child.classList.contains(selector.slice(1))) out.push(child);
        else if (child.tagName === selector.toUpperCase()) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installStubDom(): { win: EventTarget } {
  const win = new EventTarget();
  const body = new StubElement('body');
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    activeElement: body,
    body,
    createElement: (tag: string) => new StubElement(tag),
  });
  return { win };
}

function makeHudState(patch: Partial<HudState> = {}): HudState {
  return {
    flow: 'playing',
    scene: 'hub',
    place: 'Hub',
    depth: 0,
    hp: 100,
    hpMax: 100,
    energy: 100,
    energyMax: 100,
    dodgeCooling: false,
    dodgeCooldownPct: 0,
    compliance: 0,
    friction: 0,
    streak: 0,
    stims: 1,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    kills: 0,
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    sheet: {},
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
    map: { w: 0, h: 0, tiles: [], rev: 0 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    conversation: null,
    collapsePhase: 'idle',
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS },
    fps: 0,
    ...patch,
  };
}

function makeIntents(overrides: Partial<HudIntents> = {}): HudIntents {
  return {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
    ...overrides,
  };
}

function patchRun(
  sim: Sim,
  tick: number,
  patch: Partial<{
    scene: SceneId;
    depth: number;
    compliance: number;
    friction: number;
    deaths: number;
    sectorsCleared: number;
    bestDepth: number;
    kills: number;
  }>,
): void {
  const run = sim.world.get(Run);
  if (!run) throw new Error('missing Run trait');
  sim.world.set(Run, { ...run, ...patch });
  sim.world.set(Clock, { tick });
}

function finishConversation(narrator: StoryNarrator): void {
  let guard = 0;
  while (narrator.conversation() && guard++ < 100) {
    const conv = narrator.conversation();
    narrator.choose?.(conv?.choices[0]?.index ?? 0);
  }
}

/** Advances a narrator + sim through Story phases I–IV up to Chapter 16 (Turn Off the Rain). */
function reachFinale(seed: number): { sim: Sim; narrator: StoryNarrator; tick: number } {
  const sim = createSim({ seed, scene: 'hub' });
  const narrator = createNarrator(compiledStoryText, seed, null);
  let tick = 1000;
  const advance = (
    patch: Parameters<typeof patchRun>[2],
    station?: 'merchant' | 'supervisor' | 'gaffer' | 'proptable' | 'dubbing' | 'gate',
    events: SimEvent[] = [],
  ) => {
    tick += 2000;
    patchRun(sim, tick, patch);
    if (station) {
      const lines = narrator.greet(sim, station);
      finishConversation(narrator);
      return lines;
    }
    return narrator.update(sim, events);
  };

  advance({ scene: 'tenement' }); // ch 1
  advance({ scene: 'hub', sectorsCleared: 1 }, 'merchant'); // ch 2
  advance({ scene: 'foundry', sectorsCleared: 1 }); // ch 3
  advance({ scene: 'tenement', sectorsCleared: 2 }); // ch 4
  advance({ scene: 'stacks', sectorsCleared: 2, bestDepth: 3, depth: 3, deaths: 2, friction: 20 }); // ch 5
  advance({ scene: 'hub', sectorsCleared: 2, bestDepth: 3, deaths: 2, friction: 20 }, 'supervisor'); // ch 6
  advance({ scene: 'hub', sectorsCleared: 3, bestDepth: 3, deaths: 2, friction: 20 }, 'gaffer'); // ch 7
  advance({ scene: 'foundry', sectorsCleared: 3, bestDepth: 4, deaths: 3, friction: 25 }); // ch 8
  advance({ scene: 'stacks', sectorsCleared: 3, bestDepth: 5, depth: 5, deaths: 3, friction: 25 }); // ch 9
  advance({
    scene: 'tenement',
    sectorsCleared: 3,
    bestDepth: 5,
    deaths: 3,
    friction: 25,
    compliance: 60,
    kills: 200,
  }); // ch 10
  advance({ scene: 'hub', sectorsCleared: 3, bestDepth: 5, deaths: 3, friction: 25 }, 'proptable'); // ch 11
  advance({ scene: 'hub', sectorsCleared: 3, bestDepth: 5, deaths: 3, friction: 25 }, 'dubbing'); // ch 12
  advance({ scene: 'stacks', sectorsCleared: 3, bestDepth: 8, depth: 8, deaths: 3, friction: 25 }); // ch 13
  advance({ scene: 'hub', depth: 3, sectorsCleared: 3, bestDepth: 8, deaths: 3, friction: 25 }, 'supervisor'); // ch 14
  advance({ scene: 'hub', depth: 4, sectorsCleared: 3, bestDepth: 9, deaths: 3, friction: 25 });
  narrator.speakKnot(sim, 'hub5_ludo_all_zones_clear'); // the last gate is open
  finishConversation(narrator);
  advance({ scene: 'hub', depth: 4, sectorsCleared: 3, bestDepth: 9, deaths: 3, friction: 25 }, 'gate'); // ch 15
  sim.level.tilesetId = 'wet_room_finale';
  // Tern speaks first when the finale says so.
  const finale = advance(
    {
      scene: 'stacks',
      sectorsCleared: 4,
      bestDepth: 10,
      depth: 0,
      deaths: 3,
      friction: 25,
    },
    undefined,
    [{ type: 'finale', cue: 'address' }],
  ); // ch 16
  expect(finale.find((l) => l.card)?.card).toBe('CHAPTER SIXTEEN: TURN OFF THE RAIN');

  return { sim, narrator, tick };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('5.1 Boot: create director/narrator from public/story/collex.json, save and restore', () => {
  test('creates narrator from compiled public/story/collex.json and tracks dirty state across save/reload', () => {
    const sim = createSim({ seed: 13, scene: 'tenement' });
    const simCopy = createSim({ seed: 13, scene: 'tenement' });
    try {
      const narrator = createNarrator(compiledStoryText, 13, null);
      expect(narrator.save()).toBeNull();
      expect(narrator.decay()).toBe(0);
      expect(narrator.ending?.()).toBe('');

      patchRun(sim, 600, { scene: 'tenement' });
      const ch1 = narrator.update(sim, []);
      expect(ch1[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
      expect(narrator.visitCount('chapter_01')).toBe(1);
      const other = createNarrator(compiledStoryText, 77, null);
      expect(other.visitCount('chapter_01')).toBe(0);
      expect(runStorySample(compiledStoryText)).toContain('chapter_02');
      expect(narrator.visitCount('chapter_01')).toBe(1);
      expect(other.visitCount('chapter_01')).toBe(0);

      const saved = narrator.save();
      expect(typeof saved).toBe('string');
      expect(narrator.save()).toBeNull();

      // Reload into a fresh narrator using the saved string.
      const restored = createNarrator(compiledStoryText, 13, saved);
      expect(restored.save()).toBeNull();
      expect(restored.decay()).toBeCloseTo(narrator.decay(), 8);
      expect(restored.ending?.()).toBe(narrator.ending?.());
      expect(restored.visitCount('chapter_01')).toBe(1);

      // Continuing from the restored state emits the exact same lines and decay as the original.
      const wake: SimEvent = { type: 'wake', pack: 1, x: 0, z: 0, count: 3 };
      patchRun(sim, 1200, { scene: 'tenement', sectorsCleared: 1 });
      patchRun(simCopy, 1200, { scene: 'tenement', sectorsCleared: 1 });
      expect(restored.update(simCopy, [wake])).toEqual(narrator.update(sim, [wake]));

      patchRun(sim, 1500, { scene: 'hub', sectorsCleared: 1 });
      patchRun(simCopy, 1500, { scene: 'hub', sectorsCleared: 1 });
      expect(restored.greet(simCopy, 'merchant')).toEqual(narrator.greet(sim, 'merchant'));
      expect(restored.conversation()).toEqual(narrator.conversation());

      restored.choose?.(0);
      narrator.choose?.(0);
      expect(restored.conversation()).toEqual(narrator.conversation());
      expect(restored.save()).toBe(narrator.save());
    } finally {
      destroySim(sim);
      destroySim(simCopy);
    }
  });

  test('falls back cleanly when saved story JSON is corrupt and loads via registry fetch', async () => {
    const recovered = createNarrator(compiledStoryText, 7, '{not-valid-json');
    expect(recovered.ending?.()).toBe('');
    expect(recovered.decay()).toBe(0);

    const fetchStub = vi.fn(async (url: string) => {
      expect(url).toBe('/base/story/collex.json');
      return new Response(compiledStoryText, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchStub);

    const director = createStoryDirector(compiledStoryText, 5);
    director.due({
      scene: 'tenement',
      depth: 0,
      tick: 600,
      compliance: 0,
      friction: 0,
      deaths: 0,
      sectorsCleared: 0,
      bestDepth: 0,
      kills: 0,
    });
    const saved = director.save();

    const modules = await loadModules({
      testMode: false,
      seed: 5,
      story: saved,
      base: '/base/',
      warn: () => {},
    });
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(modules.narrator).not.toBeNull();
    expect(modules.narrator?.decay()).toBeCloseTo(director.progress() * STORY_DECAY, 8);
  });
});

describe('5.2 HUD: StoryLines as barks/subtitles, title cards, interactive choices, interface decay', () => {
  test('feeds StoryLines with and without title cards into HudSync and the subtitles DOM', () => {
    vi.useFakeTimers();
    installStubDom();

    const sim = createSim({ seed: 7, scene: 'tenement' });
    const narrator = createNarrator(compiledStoryText, 7, null);
    const rig = createCameraRig(16 / 9);
    const hudSync = createHudSync(new THREE.Vector3());
    const barksPart = createBarks();

    try {
      // Chapter 1 emits a line carrying a title card plus an opening stage line.
      patchRun(sim, 600, { scene: 'tenement' });
      const ch1Lines = narrator.update(sim, []);
      expect(ch1Lines).toHaveLength(2);
      expect(ch1Lines[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');

      // Reactive wake bark carries speaker and line without a title card.
      patchRun(sim, 1200, { scene: 'tenement' });
      const wakeLines = narrator.update(sim, [{ type: 'wake', pack: 1, x: 0, z: 0, count: 4 }]);
      expect(wakeLines.length).toBeGreaterThan(0);
      expect(wakeLines[0]?.card).toBeUndefined();

      for (const l of [...ch1Lines, ...wakeLines]) hudSync.bark(l.speaker, l.line);
      const patch = hudSync.build(sim, [], rig, { x: 0, z: 0 }, { w: 1280, h: 720 }, 1 / 60);
      expect(patch.barks?.length).toBe(ch1Lines.length + wakeLines.length);
      expect(patch.barks?.length).toBeLessThanOrEqual(HUD_SYNC.maxBarks);

      barksPart.update(makeHudState({ barks: patch.barks ?? [] }));
      const el = barksPart.el as unknown as StubElement;
      expect(el.hidden).toBe(false);
      // Two show at once, the others wait their turn.
      expect(el.children.length).toBe(2);
      // The title card is a stage tag: only its line shows, without a speaker.
      expect(ch1Lines[0]?.speaker).toBe('titlecard');
      expect(el.children[0]?.children.map((c) => c.textContent)).toEqual([ch1Lines[0]?.line]);

      vi.advanceTimersByTime(BARK_LIFETIME_MS * (patch.barks?.length ?? 0));
      expect(el.children.length).toBe(0);
    } finally {
      barksPart.dispose?.();
      destroySim(sim);
    }
  });

  test('renders interactive conversation choices and advances narrator via click and keyboard', () => {
    const { win } = installStubDom();
    const sim = createSim({ seed: 7, scene: 'hub' });
    const narrator = createNarrator(compiledStoryText, 7, null);
    const sounds: string[] = [];
    const intents = makeIntents({
      uiSound: (n) => sounds.push(n),
      chooseStory: (index) => narrator.choose?.(index),
    });
    const convPart = createConversation(createUi(intents), intents);

    try {
      patchRun(sim, 1000, { scene: 'hub', sectorsCleared: 1 });
      const greeted = narrator.greet(sim, 'merchant');
      expect(greeted[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');

      const first = narrator.conversation();
      expect(first?.choices.length).toBe(3);

      convPart.update(makeHudState({ flow: 'playing', conversation: first }));
      const root = convPart.el as unknown as StubElement;
      expect(root.hidden).toBe(false);

      const buttons = root.querySelectorAll('.story-choice');
      expect(buttons).toHaveLength(3);
      expect(buttons[0]?.children[0]?.textContent).toBe('[1]');

      // Click choice 0, then verify conversation updates with the next lines/choices.
      buttons[0]?.click();
      const second = narrator.conversation();
      expect(second).not.toEqual(first);
      expect(sounds).toContain('click');

      convPart.update(makeHudState({ flow: 'playing', conversation: second }));
      if (second && second.choices.length > 0) {
        // Keyboard shortcut '1' picks the first offered choice.
        const keyEvt = new Event('keydown', { cancelable: true }) as Event & { key: string };
        keyEvt.key = '1';
        win.dispatchEvent(keyEvt);
      }
      finishConversation(narrator);
      expect(narrator.conversation()).toBeNull();

      convPart.update(makeHudState({ flow: 'playing', conversation: null }));
      expect(root.hidden).toBe(true);
    } finally {
      convPart.dispose?.();
      destroySim(sim);
    }
  });

  test('grows interface decay from story progress() and updates HUD labels and decay FX', () => {
    installStubDom();
    const { sim, narrator } = reachFinale(21);
    const decayFx = createDecayFx();
    try {
      // Story decay reaches near STORY_DECAY (0.4) after 16 chapters and high knowledge.
      const storyDecay = narrator.decay();
      expect(storyDecay).toBeGreaterThan(0.3);
      expect(storyDecay).toBeLessThanOrEqual(STORY_DECAY);

      // Combined with friction decay (0.6 max) as in game.ts, HUD crosses slip/leak thresholds.
      const run = sim.world.get(Run);
      const combined = Math.min(1, ((run?.friction ?? 0) / 100) * 0.6 + storyDecay);
      expect(combined).toBeGreaterThanOrEqual(DECAY_SLIP);
      expect(labelsFor(0).dots).toBe('shapes');
      expect(labelsFor(DECAY_LEAK + 0.05).dots).toBe('marks');

      decayFx.update(makeHudState({ decay: combined }));
      const el = decayFx.el as unknown as StubElement;
      expect(el.style.getPropertyValue('--decay')).toBe(combined.toFixed(2));
      expect(el.classList.contains('decay-on')).toBe(true);
    } finally {
      destroySim(sim);
    }
  });
});

describe('5.3 Sim glue: StoryContext per frame, due on scene entry, greet on station open', () => {
  test('builds StoryContext from Run and Clock without mutating ECS state, triggering due on scene entry', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const narrator = createNarrator(compiledStoryText, 7, null);
      // In the hub with zero sectors cleared, due() produces no chapter.
      patchRun(sim, 600, { scene: 'hub' });
      expect(narrator.update(sim, [])).toEqual([]);

      // Entering a sector sets scene='tenement'; update() runs due(ctx) + onEvents(events, ctx).
      patchRun(sim, 800, { scene: 'tenement', compliance: 15, friction: 5, kills: 3 });
      const beforeRun = { ...sim.world.get(Run) };
      const beforeClock = { ...sim.world.get(Clock) };

      const lines = narrator.update(sim, [{ type: 'level', scene: 'tenement', depth: 0 }]);
      expect(lines.some((l) => l.card === 'CHAPTER ONE: CYCLE FORTY-ONE')).toBe(true);
      expect(lines.length).toBeGreaterThanOrEqual(2);

      // Narrator is strictly read-only toward the simulation.
      expect(sim.world.get(Run)).toEqual(beforeRun);
      expect(sim.world.get(Clock)).toEqual(beforeClock);

      // Missing Run trait degrades safely to an empty list.
      sim.world.remove(Run);
      expect(narrator.update(sim, [])).toEqual([]);
    } finally {
      destroySim(sim);
    }
  });

  test('calls greet on station open: starts ready talk chapter, falls back to vendor greeting, skips exit', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const narrator = createNarrator(compiledStoryText, 7, null);

      // Before sectorsCleared >= 1 or deaths >= 1, merchant gives a regular greeting without a card.
      patchRun(sim, 600, { scene: 'hub', sectorsCleared: 0, deaths: 0 });
      const plainGreet = narrator.greet(sim, 'merchant');
      expect(plainGreet.length).toBeGreaterThan(0);
      expect(plainGreet[0]?.card).toBeUndefined();
      expect(narrator.conversation()).toBeNull();

      // Exit never greets.
      expect(narrator.greet(sim, 'exit')).toEqual([]);

      // Clearing a sector unlocks Chapter 2 at the merchant station.
      patchRun(sim, 1200, { scene: 'hub', sectorsCleared: 1 });
      const chapterGreet = narrator.greet(sim, 'merchant');
      expect(chapterGreet[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
      expect(narrator.conversation()?.choices.length).toBe(3);

      // Re-opening the same station while conversation is active returns its lines without duplicating.
      expect(narrator.greet(sim, 'merchant')).toEqual(chapterGreet);
    } finally {
      destroySim(sim);
    }
  });
});

describe('5.4 Collapse sequence: read ending() and call collapse() for echo lines', () => {
  const makeControls = (): PostControls => ({
    shift: 0,
    flash: 0,
    flashColor: new THREE.Color(),
    fade: 0,
    focus: 10,
    collapse: 0,
    collapseSnap: 0,
    collapseTime: 0,
  });

  test('refusal ending triggers CollapseController and produces Collapse echo lines for HUD barks', () => {
    installStubDom();
    const { sim, narrator } = reachFinale(21);
    const collapse = createCollapseController();
    const rig = createCameraRig(16 / 9);
    const hudSync = createHudSync(new THREE.Vector3());
    let retried = false;
    const collapseOverlay = createCollapseOverlay(makeIntents({ newTake: () => (retried = true) }));

    try {
      expect(narrator.ending?.()).toBe('');
      expect(narrator.collapse()).toEqual([]);

      // Choose refusal ("Do not swing.") -> ("Say: it is only a roof.") -> ending = 'quiet'.
      expect(narrator.conversation()?.choices.map((c) => c.text)).toEqual([
        'Raise the pole-cannon.',
        'Do not swing.',
      ]);
      narrator.choose?.(1);
      narrator.choose?.(0);
      expect(narrator.ending?.()).toBe('quiet');

      // Game loop checks ending() and starts Collapse, then feeds collapse() lines into hudSync.
      const ending = narrator.ending?.() ?? '';
      if (collapse.phase === 'idle' && (ending === 'quiet' || ending === 'courtesy' || ending === 'audit')) {
        collapse.start();
      }
      expect(collapse.phase).toBe('running');

      const echoes: StoryLine[] = [];
      for (let i = 0; i < 4; i++) {
        for (const l of narrator.collapse()) {
          echoes.push({ ...l, id: '' });
          hudSync.bark(l.speaker, l.line);
        }
      }
      expect(echoes.length).toBe(4);
      expect(echoes.every((e) => e.speaker.length > 0 && e.line.length > 0)).toBe(true);

      const patch = hudSync.build(sim, [], rig, { x: 0, z: 0 }, { w: 1280, h: 720 }, 1 / 60);
      expect(patch.barks?.length).toBe(4);

      // Advance Collapse timeline through running -> hold -> prompt and verify overlay reactivity.
      const controls = makeControls();
      collapse.update(COLLAPSE.duration + COLLAPSE.snapDuration + 1, rig.camera, controls, { x: 0, z: 0 });
      expect(collapse.phase).toBe('hold');
      collapseOverlay.update(makeHudState({ collapsePhase: collapse.phase }));
      const overlayEl = collapseOverlay.el as unknown as StubElement;
      const promptBtn = overlayEl.children[0];
      expect(overlayEl.hidden).toBe(false);
      expect(promptBtn?.hidden).toBe(true);

      collapse.update(COLLAPSE.holdDuration + 1, rig.camera, controls, { x: 0, z: 0 });
      expect(collapse.phase).toBe('prompt');
      collapseOverlay.update(makeHudState({ collapsePhase: collapse.phase }));
      expect(promptBtn?.hidden).toBe(false);

      promptBtn?.click();
      expect(retried).toBe(true);
    } finally {
      collapse.dispose();
      destroySim(sim);
    }
  });

  test('renewal ending sets ending="renewal" without Collapse echoes', () => {
    const { sim, narrator } = reachFinale(21);
    try {
      narrator.choose?.(0); // "Raise the pole-cannon."
      expect(narrator.ending?.()).toBe(''); // the Pale Sovereign has risen, nothing is settled
      sim.world.set(Clock, { tick: 9_000_000 });
      expect(narrator.speakKnot(sim, 'chapter_16_sovereign_down').some((l) => l.card)).toBe(true);
      expect(narrator.ending?.()).toBe('renewal');
      expect(narrator.collapse()).toEqual([]);
    } finally {
      destroySim(sim);
    }
  });
});
