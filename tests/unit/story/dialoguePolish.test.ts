import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { classify, readSources } from '../../../scripts/story-build.mjs';
import { createDialogueVoice } from '../../../src/engine/audio/dialogueVoice';
import { createConversation } from '../../../src/game/hud/conversation';
import { createDialogueTyping } from '../../../src/game/hud/dialogueTyping';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { createNarrator } from '../../../src/game/story/narrator';
import { json } from './helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dialogueVoice buffer caching', () => {
  test('caches at most 12 syllable AudioBuffers per (ctx, speaker) across repeated glyphs', () => {
    const createBuffer = vi.fn(() => ({ copyToChannel: vi.fn(), duration: 0.01 }));
    const node = {
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
      gain: { cancelScheduledValues() {}, setTargetAtTime() {} },
    };
    const ctx = {
      currentTime: 0,
      createBuffer,
      createBufferSource: () => ({ ...node, buffer: null as unknown }),
      createGain: () => ({ ...node }),
    };

    const voice = createDialogueVoice({ context: ctx } as unknown as GainNode);
    const text = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (const ch of text) {
      voice('K-04', ch);
      ctx.currentTime += 0.2;
    }

    expect(createBuffer.mock.calls.length).toBeGreaterThan(0);
    expect(createBuffer.mock.calls.length).toBeLessThanOrEqual(12);

    // A second voice instance on the same context reuses the cached buffers.
    const callsAfterFirst = createBuffer.mock.calls.length;
    const voice2 = createDialogueVoice({ context: ctx } as unknown as GainNode);
    for (const ch of text) {
      voice2('K-04', ch);
      ctx.currentTime += 0.2;
    }
    expect(createBuffer.mock.calls.length).toBe(callsAfterFirst);
  });
});

describe('dialogueTyping remark muting and rAF batching', () => {
  class MiniNode {
    nodeType: number;
    textContent: string;
    parentElement: MiniEl | null = null;
    constructor(nodeType: number, textContent = '') {
      this.nodeType = nodeType;
      this.textContent = textContent;
    }
    replaceWith(...nodes: (MiniNode | string)[]): void {
      if (!this.parentElement) return;
      const list = this.parentElement.childNodes;
      const idx = list.indexOf(this);
      if (idx < 0) return;
      const mapped = nodes.map((n) => (typeof n === 'string' ? new MiniNode(3, n) : n));
      for (const m of mapped) m.parentElement = this.parentElement;
      list.splice(idx, 1, ...mapped);
      this.parentElement = null;
    }
    remove(): void {
      if (!this.parentElement) return;
      const idx = this.parentElement.childNodes.indexOf(this);
      if (idx >= 0) this.parentElement.childNodes.splice(idx, 1);
      this.parentElement = null;
    }
  }

  class MiniEl extends MiniNode {
    tagName: string;
    childNodes: MiniNode[] = [];
    dataset: Record<string, string> = {};
    hidden = false;
    private attrs = new Map<string, string>();
    private classes = new Set<string>();
    private styles = new Map<string, string>();
    private listeners = new Map<string, Array<(e: unknown) => void>>();
    style = {
      getPropertyValue: (k: string) => this.styles.get(k) ?? '',
      setProperty: (k: string, v: string) => void this.styles.set(k, v),
      removeProperty: (k: string) => void this.styles.delete(k),
    };
    classList = {
      add: (c: string) => void this.classes.add(c),
      remove: (c: string) => void this.classes.delete(c),
      contains: (c: string) => this.classes.has(c),
      toggle: (c: string, f?: boolean) => {
        const on = f ?? !this.classes.has(c);
        if (on) this.classes.add(c);
        else this.classes.delete(c);
        return on;
      },
    };
    constructor(tag: string) {
      super(1, '');
      this.tagName = tag.toUpperCase();
    }
    get firstChild(): MiniNode | null {
      return this.childNodes[0] ?? null;
    }
    get children(): MiniEl[] {
      return this.childNodes.filter((n): n is MiniEl => n instanceof MiniEl);
    }
    set className(v: string) {
      this.classes = new Set(v.split(/\s+/).filter(Boolean));
    }
    get className(): string {
      return [...this.classes].join(' ');
    }
    setAttribute(k: string, v: string): void {
      this.attrs.set(k, v);
      if (k === 'class') this.className = v;
      if (k === 'hidden') this.hidden = true;
      if (k.startsWith('data-')) {
        const key = k.slice(5).replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
        this.dataset[key] = v;
      }
    }
    getAttribute(k: string): string | null {
      return this.attrs.get(k) ?? null;
    }
    removeAttribute(k: string): void {
      this.attrs.delete(k);
      if (k === 'hidden') this.hidden = false;
    }
    append(...nodes: (MiniNode | string)[]): void {
      for (const n of nodes) {
        const node = typeof n === 'string' ? new MiniNode(3, n) : n;
        node.parentElement = this;
        this.childNodes.push(node);
      }
    }
    replaceChildren(...nodes: (MiniNode | string)[]): void {
      for (const c of this.childNodes) c.parentElement = null;
      this.childNodes = [];
      this.append(...nodes);
    }
    contains(target: unknown): boolean {
      return target === this || this.children.some((c) => c.contains(target));
    }
    addEventListener(type: string, fn: (e: unknown) => void): void {
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    click(): void {
      for (const fn of this.listeners.get('click') ?? []) fn({ type: 'click', target: this });
    }
    querySelector<T = MiniEl>(selector: string): T | null {
      return (this.querySelectorAll(selector)[0] ?? null) as T | null;
    }
    querySelectorAll(selector: string): MiniEl[] {
      const out: MiniEl[] = [];
      const walk = (el: MiniEl) => {
        for (const c of el.children) {
          if (selector.startsWith('.') && c.classList.contains(selector.slice(1))) out.push(c);
          else if (selector.startsWith('[data-testid=')) {
            const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
            if (c.getAttribute('data-testid') === id) out.push(c);
          }
          walk(c);
        }
      };
      walk(this);
      return out;
    }
  }

  function installMiniDom() {
    let rafId = 0;
    const rafQueue = new Map<number, FrameRequestCallback>();
    const winTarget = new EventTarget();
    const win = Object.assign(winTarget, {
      location: { search: '' },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: (cb: FrameRequestCallback) => {
        const id = ++rafId;
        rafQueue.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id: number) => void rafQueue.delete(id),
    });
    const body = new MiniEl('body');
    const doc = Object.assign(new EventTarget(), {
      hidden: false,
      activeElement: body,
      body,
      createElement: (tag: string) => new MiniEl(tag),
      querySelector: () => null,
    });
    vi.stubGlobal('Node', { TEXT_NODE: 3 });
    vi.stubGlobal('HTMLElement', MiniEl);
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', doc);
    const flushFrame = (ts: number) => {
      const entries = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of entries) cb(ts);
    };
    return { win, doc, flushFrame, pendingFrames: () => rafQueue.size };
  }

  test('mutes .story-remark stage directions so characters never voice third-person narration', () => {
    const { flushFrame } = installMiniDom();
    const lines = new MiniEl('div');
    const row = new MiniEl('p');
    row.setAttribute('class', 'story-line');
    row.setAttribute('data-voice', 'PHILIPPA MARROW');
    const remark = new MiniEl('span');
    remark.setAttribute('class', 'story-remark');
    remark.append('she says.');
    row.append('Hi, ', remark, ' Go.');
    lines.append(row);

    const calls: Array<[string | null, string | undefined]> = [];
    const typing = createDialogueTyping(lines as unknown as HTMLElement, (name, glyph) =>
      calls.push([name, glyph]),
    );
    typing.play(false);
    expect(typing.isTyping()).toBe(true);

    // Step across the entire line.
    flushFrame(0);
    flushFrame(1000);
    expect(typing.isTyping()).toBe(false);

    const voicedGlyphs = calls.filter(([name]) => name !== null).map(([, g]) => g);
    expect(voicedGlyphs.join('')).toBe('Hi,Go.');
    expect(calls.some(([name]) => name === null)).toBe(true);
  });

  test('conversation Space and click .story-lines skip typing without latching reducedMotion on note updates', () => {
    const { win, flushFrame } = installMiniDom();
    vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as gsap.core.Tween);
    vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});
    const chosen: number[] = [];
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
      chooseStory: (i) => chosen.push(i),
    };
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as MiniEl;

    const makeState = (note?: string): HudState => ({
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
      sheet: {},
      prompt: null,
      openStation: null,
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
      telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
      map: { w: 0, h: 0, tiles: [], rev: 0 },
      me: { x: 0, z: 0, angle: 0 },
      azimuth: 0,
      dots: [],
      barks: [],
      conversation: {
        lines: Array.from({ length: 6 }, (_, i) => ({ speaker: 'kroll', line: `Line number ${i + 1}.` })),
        choices: [{ index: 0, text: 'Proceed.', ...(note ? { note } : {}) }],
      },
      collapsePhase: 'idle',
      floats: [],
      loot: [],
      decay: 0,
      settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
      fps: 0,
    });

    // Opening page 1 starts typing.
    part.update(makeState());
    expect(root.querySelector('[data-testid=story-skip]')?.hidden).toBe(false);

    // Space finishes typing without advancing the page or picking a choice.
    const spaceEvt = Object.assign(new Event('keydown', { cancelable: true }), { key: ' ', code: 'Space' });
    win.dispatchEvent(spaceEvt);
    expect(spaceEvt.defaultPrevented).toBe(true);
    expect(root.querySelector('[data-testid=story-skip]')?.hidden).toBe(true);
    expect(chosen).toEqual([]);

    // A choice note update skips re-typing on page 1, and must NOT permanently latch reducedMotion=true.
    part.update(makeState('Warning note.'));
    expect(root.querySelector('[data-testid=story-skip]')?.hidden).toBe(true);

    // Turning to page 2 still animates typing!
    root.querySelector('[data-testid=story-continue]')?.click();
    expect(root.querySelector('[data-testid=story-skip]')?.hidden).toBe(false);
    flushFrame(0);

    // Clicking .story-lines skips typing on page 2 without choosing.
    root.querySelector('.story-lines')?.click();
    expect(root.querySelector('[data-testid=story-skip]')?.hidden).toBe(true);
    expect(chosen).toEqual([]);

    part.dispose?.();
  });
});

describe('narrator knot scanning', () => {
  test('createNarrator does not invoke JSON.parse a second time beyond Story construction', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    createNarrator(json, 7, null);
    // inkjs Story parses the full story JSON once; narrator's extractKnotNames must NOT parse it again.
    expect(parseSpy.mock.calls.filter(([arg]) => arg === json)).toHaveLength(1);
  });
});

describe('story dialogue craft guardrails', () => {
  test('zero P0 continuity/typo bugs, zero purely-functional boilerplate, zero as-if similes, crisp Kroll cadence', () => {
    const files = readSources();
    let krollLines = 0;
    let krollWords = 0;

    for (const [name, text] of Object.entries(files)) {
      for (const raw of text.split('\n')) {
        if (classify(raw) === 'skip') continue;
        const spoken = raw
          .replace(/\s#.*$/, '')
          .replace(/^\s*[*+-]\s*(\[[^\]]*\])?/, '')
          .trim();
        expect(spoken, `${name}: Staging Bay 04`).not.toMatch(/Staging Bay 04/i);
        expect(spoken, `${name}: Directorate`).not.toMatch(/\bDirectorate\b/i);
        expect(spoken, `${name}: 04:Four`).not.toMatch(/04:Four/i);
        expect(spoken, `${name}: In lost pictures`).not.toMatch(/In lost pictures/i);
        expect(spoken, `${name}: purely functional`).not.toMatch(/\bpurely functional\b/i);
        expect(spoken, `${name}: as if`).not.toMatch(/\bas if\b/i);
        expect(spoken, `${name}: I'm sorry`).not.toMatch(/\bI'm sorry\b|\bI am sorry\b/i);
        if (/#speaker:kroll\b/.test(raw)) {
          krollLines++;
          krollWords += spoken.split(/\s+/).filter(Boolean).length;
        }
      }
    }

    expect(krollLines).toBeGreaterThan(50);
    expect(krollWords / krollLines).toBeLessThan(13.5);

    // hub3_solis_* knots must speak as solis, never gaffer.
    const act3 = files['act3.ink'] ?? '';
    for (const knot of ['hub3_solis_arrival', 'hub3_solis_bloom_clear', 'hub3_solis_prism_clear']) {
      const start = act3.indexOf(`=== ${knot} ===`);
      expect(start).toBeGreaterThan(-1);
      const next = act3.indexOf('\n=== ', start + 4);
      const body = act3.slice(start, next > 0 ? next : undefined);
      expect(body, knot).not.toContain('#speaker:gaffer');
      expect(body, knot).toContain('#speaker:solis');
    }
  });
});
