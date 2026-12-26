import { describe, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../../src/game/contracts/hudState';
import { createConversation } from '../../../src/game/hud/conversation';
import { createUi } from '../../../src/game/hud/ui';
import { createNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { json } from './helpers';

type FakeStyle = {
  values: Record<string, string>;
  getPropertyValue(k: string): string;
  setProperty(k: string, v: string): void;
  removeProperty(k: string): void;
};

type FakeEl = {
  tagName: string;
  children: FakeEl[];
  attrs: Record<string, string>;
  style: FakeStyle;
  classList: {
    add(...c: string[]): void;
    remove(...c: string[]): void;
    toggle(c: string, f?: boolean): void;
  };
  hidden: boolean;
  textContent: string;
  className: string;
  listeners: Record<string, Array<(e?: unknown) => void>>;
  setAttribute(k: string, v: string): void;
  getAttribute(k: string): string | null;
  removeAttribute(k: string): void;
  append(...nodes: (FakeEl | string)[]): void;
  replaceChildren(...nodes: (FakeEl | string)[]): void;
  addEventListener(type: string, fn: (e?: unknown) => void): void;
  removeEventListener(type: string, fn: (e?: unknown) => void): void;
  click(): void;
  focus(): void;
  contains(other: unknown): boolean;
  querySelector(): null;
  querySelectorAll(): FakeEl[];
};

function makeEl(tag: string): FakeEl {
  const styleValues: Record<string, string> = {};
  const el: FakeEl = {
    tagName: tag.toUpperCase(),
    children: [],
    attrs: {},
    style: {
      values: styleValues,
      getPropertyValue: (k) => styleValues[k] ?? '',
      setProperty: (k, v) => {
        styleValues[k] = v;
      },
      removeProperty: (k) => {
        delete styleValues[k];
      },
    },
    classList: { add() {}, remove() {}, toggle() {} },
    hidden: false,
    textContent: '',
    className: '',
    listeners: {},
    setAttribute(k, v) {
      this.attrs[k] = v;
      if (k === 'class') this.className = v;
    },
    getAttribute(k) {
      return this.attrs[k] ?? null;
    },
    removeAttribute(k) {
      delete this.attrs[k];
    },
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'string') this.textContent += n;
        else this.children.push(n);
      }
    },
    replaceChildren(...nodes) {
      this.children = [];
      this.textContent = '';
      this.append(...nodes);
    },
    addEventListener(type, fn) {
      this.listeners[type] ??= [];
      this.listeners[type]?.push(fn);
    },
    removeEventListener(type, fn) {
      this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn);
    },
    click() {
      for (const fn of this.listeners.click ?? []) fn();
    },
    focus() {},
    contains(other) {
      return other === this || this.children.some((c) => c.contains(other));
    },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return el;
}

function stubDom() {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const winListeners: Record<string, Array<(e: unknown) => void>> = {};
  const fakeDoc = {
    createElement: (tag: string) => makeEl(tag),
    createTextNode: (text: string) => text,
    activeElement: null,
  };
  const fakeWin = {
    location: null,
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      winListeners[type] ??= [];
      winListeners[type]?.push(fn);
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      winListeners[type] = (winListeners[type] ?? []).filter((f) => f !== fn);
    },
  };
  vi.stubGlobal('document', fakeDoc);
  vi.stubGlobal('window', fakeWin);
  return () => {
    vi.stubGlobal('document', prevDoc);
    vi.stubGlobal('window', prevWin);
  };
}

function baseState(over: Partial<HudState> = {}): HudState {
  return {
    flow: 'playing',
    scene: 'hub',
    place: 'OUTPOST-04',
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
    sheet: {} as HudState['sheet'],
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 10, stimPrice: 5 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
    map: { w: 1, h: 1, tiles: [1], rev: 1 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
    fps: 0,
    ...over,
  };
}

describe('story #sfx: and #mood: propagation', () => {
  test('createNarrator preserves sfx and mood tags and omits them when absent', () => {
    const narrator = createNarrator(json, 7, null);
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const lines = narrator.speakKnot(sim, 'chapter_02');
      expect(lines.length).toBeGreaterThanOrEqual(2);

      const slateLine = lines.find((l) => l.sfx === 'slate');
      const hushLine = lines.find((l) => l.mood === 'hush');
      const plainLine = lines.find(
        (l) => l.sfx === undefined && l.mood === undefined && l.card === undefined,
      );

      expect(slateLine).toBeDefined();
      expect(hushLine).toBeDefined();
      expect(plainLine).toBeDefined();
      expect(Object.keys(plainLine as object).sort()).toEqual(['line', 'speaker']);

      const conv = narrator.conversation();
      expect(conv).not.toBeNull();
      expect(conv?.lines.some((l) => l.sfx === 'slate')).toBe(true);
      expect(conv?.lines.some((l) => l.mood === 'hush')).toBe(true);
    } finally {
      destroySim(sim);
    }
  });

  test('createConversation fires deduped storySfx, carries forward storyMood, and clears mood on close', () => {
    const restore = stubDom();
    try {
      const storySfx = vi.fn();
      const storyMood = vi.fn();
      const intents: HudIntents = {
        command: vi.fn(),
        flow: vi.fn(),
        openStation: vi.fn(),
        toggleInventory: vi.fn(),
        settings: vi.fn(),
        uiSound: vi.fn(),
        storySfx,
        storyMood,
        chooseStory: vi.fn(),
        postponeStory: vi.fn(),
      };
      const part = createConversation(createUi(intents), intents);

      // Build two pages (4 lines per page):
      // page 1 has duplicate sfx:'slate' + mood:'hush'; page 2 has sfx:'clank' + no mood (carries 'hush').
      const conv = {
        lines: [
          { speaker: 'stage', line: 'Line one', sfx: 'slate', mood: 'hush' },
          { speaker: 'stage', line: 'Line two', sfx: 'slate' },
          { speaker: 'stage', line: 'Line three' },
          { speaker: 'stage', line: 'Line four' },
          { speaker: 'stage', line: 'Line five', sfx: 'clank' },
        ],
        choices: [{ index: 0, text: 'Reply' }],
      };

      part.update(baseState({ conversation: conv }));
      expect(storySfx).toHaveBeenCalledTimes(1);
      expect(storySfx).toHaveBeenCalledWith('slate');
      expect(storyMood).toHaveBeenLastCalledWith('hush');

      // Re-updating with the same page does not re-fire sfx.
      part.update(baseState({ conversation: conv }));
      expect(storySfx).toHaveBeenCalledTimes(1);

      // Advance to page 2 via the Continue button.
      const choicesEl = (part.el as unknown as FakeEl).children[3];
      const continueBtn = choicesEl?.children[0];
      expect(continueBtn?.attrs['data-testid']).toBe('story-continue');
      continueBtn?.click();

      expect(storySfx).toHaveBeenCalledWith('clank');
      expect(storyMood).toHaveBeenLastCalledWith('hush');

      // Closing clears mood to null.
      part.close();
      expect(storyMood).toHaveBeenLastCalledWith(null);

      part.dispose?.();
    } finally {
      restore();
    }
  });
});
