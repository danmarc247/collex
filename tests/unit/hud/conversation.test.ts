import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createConversation } from '../../../src/game/hud/conversation';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { hubAmbientBark } from '../../../src/game/story/narrator';
import type { StationKind } from '../../../src/sim/level/schema';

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

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.textContent = '';
    this.append(...nodes);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const child of this.children) {
      if (child.contains(target)) return true;
    }
    return false;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn({ type: 'click', target: this });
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

function installDom(opts: { search?: string; prefersReducedMotion?: boolean } = {}) {
  const winTarget = new EventTarget();
  const win = Object.assign(winTarget, {
    location: { search: opts.search ?? '?test=1' },
    matchMedia: (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? Boolean(opts.prefersReducedMotion) : false,
    }),
  });
  const docTarget = new EventTarget();
  const body = new StubElement('body');
  const doc = Object.assign(docTarget, {
    activeElement: body,
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: () => null,
  });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { win, doc, body };
}

function makeState(patch: Partial<HudState> = {}): HudState {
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

function dispatchClick(doc: EventTarget, target: unknown): void {
  const evt = new Event('click', { cancelable: true });
  Object.defineProperty(evt, 'target', { value: target, configurable: true });
  doc.dispatchEvent(evt);
}

function dispatchKey(win: EventTarget, key: string): Event {
  const evt = new Event('keydown', { cancelable: true }) as Event & { key: string };
  evt.key = key;
  win.dispatchEvent(evt);
  return evt;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Outpost-04 operator conversation dialog (src/game/hud/conversation.ts)', () => {
  test('renders OUTPOST-04 // <SPEAKER> header, lines, and crisp 1-3 keycap indicators', () => {
    installDom();
    const intents = makeIntents();
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;
    expect(root.hidden).toBe(true);

    part.update(
      makeState({
        conversation: {
          lines: [
            { speaker: 'k04', line: 'Check supply pressure.' },
            { speaker: 'merchant', line: 'Bay 04 seals are holding.' },
          ],
          choices: [
            { index: 0, text: 'Request plating.' },
            { index: 1, text: 'Check telemetry.' },
            { index: 2, text: 'Verify rail lock.' },
            { index: 3, text: 'Close channel.' },
          ],
        },
      }),
    );

    expect(root.hidden).toBe(false);
    expect(root.getAttribute('data-open')).toBe('true');
    expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toBe(
      'OUTPOST-04 // PELL HARGREAVE',
    );

    expect(root.querySelector('[data-testid=story-close]')?.textContent).toContain('Later');
    expect(root.querySelector('[data-testid=story-help]')?.textContent).toContain('1–3');
    const lines = root.querySelectorAll('.story-line');
    expect(lines).toHaveLength(2);
    expect(lines[0]?.children[0]?.textContent).toBe('K-04: ');
    expect(lines[1]?.children[0]?.textContent).toBe('PELL HARGREAVE: ');

    const buttons = root.querySelectorAll('.story-choice');
    expect(buttons).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      const keycap = buttons[i]?.children[0];
      expect(keycap?.tagName).toBe('KBD');
      expect(keycap?.textContent).toBe(`[${i + 1}]`);
      expect(keycap?.getAttribute('data-key')).toBe(String(i + 1));
    }

    // Stays hidden outside playing flow.
    part.update(
      makeState({
        flow: 'paused',
        conversation: {
          lines: [{ speaker: 'supervisor', line: 'Standby.' }],
          choices: [{ index: 0, text: 'Acknowledge.' }],
        },
      }),
    );
    expect(root.hidden).toBe(true);
    part.dispose?.();
  });

  test('a long talk is shown whole, four lines per page, with the choices on the last page', () => {
    const { win } = installDom();
    const chosen: number[] = [];
    const intents = makeIntents({ chooseStory: (idx) => chosen.push(idx) });
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;
    const lines = Array.from({ length: 10 }, (_, i) => ({
      speaker: i < 4 ? 'merchant' : 'k04',
      line: `Line ${i + 1}.`,
    }));
    const state = makeState({ conversation: { lines, choices: [{ index: 0, text: 'Yes.' }] } });
    const shown = () => root.querySelectorAll('.story-line').map((l) => l.textContent);
    const next = () => root.querySelector('[data-testid=story-continue]');

    part.update(state);
    expect(shown()).toEqual(['Line 1.', 'Line 2.', 'Line 3.', 'Line 4.']);
    expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toContain('PELL HARGREAVE');
    expect(root.querySelector('[data-testid=story-choice-0]')).toBeNull();
    next()?.click();
    // The same conversation arrives with every frame and must not turn the page back.
    part.update(state);
    expect(shown()).toEqual(['Line 5.', 'Line 6.', 'Line 7.', 'Line 8.']);
    expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toContain('K-04');
    dispatchKey(win, '1');
    expect(shown()).toEqual(['Line 9.', 'Line 10.']);
    expect(next()).toBeNull();
    expect(chosen).toEqual([]);
    root.querySelector('[data-testid=story-choice-0]')?.click();
    expect(chosen).toEqual([0]);

    part.update(makeState({ conversation: { lines: lines.slice(0, 5), choices: [] } }));
    expect(shown()).toEqual(['Line 1.', 'Line 2.', 'Line 3.', 'Line 4.']);
    part.dispose?.();
  });

  test('the last page of a talk without choices has the same button, and it closes the talk', () => {
    const { win } = installDom();
    const chosen: number[] = [];
    const intents = makeIntents({ chooseStory: (idx) => chosen.push(idx) });
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;
    const lines = Array.from({ length: 5 }, (_, i) => ({ speaker: 'k04', line: `Line ${i + 1}.` }));
    for (const press of [
      () => root.querySelector('[data-testid=story-continue]')?.click(),
      () => dispatchKey(win, '1'),
    ]) {
      chosen.length = 0;
      part.update(makeState({ conversation: { lines, choices: [] } }));
      press();
      expect(root.hidden).toBe(false);
      press();
      expect(root.hidden).toBe(true);
      expect(chosen).toEqual([0]);
      part.update(makeState());
    }
    part.dispose?.();
  });

  test('a talk closed before its last answer stays away until it is asked for again', () => {
    installDom();
    const part = createConversation(createUi(makeIntents()), makeIntents());
    const root = part.el as unknown as StubElement;
    const talk = { lines: [{ speaker: 'ludo', line: 'Frame clear.' }], choices: [{ index: 0, text: 'Go.' }] };
    part.update(makeState({ conversation: talk }));
    part.close();
    part.update(makeState({ conversation: talk }));
    expect(root.hidden).toBe(true);
    part.update(makeState({ conversation: { ...talk, asked: 1 } }));
    expect(root.hidden).toBe(false);
  });

  test('an open question that must be answered cannot be closed, only answered', () => {
    const { win, doc, body } = installDom();
    const part = createConversation(createUi(makeIntents()), makeIntents());
    const root = part.el as unknown as StubElement;
    const lines = [{ speaker: 'interlocutor', line: 'Well?' }];
    expect(part.isMustAnswer()).toBe(false);
    part.update(
      makeState({ conversation: { lines, choices: [{ index: 0, text: 'Raise it.' }], mustAnswer: true } }),
    );
    expect(part.isMustAnswer()).toBe(true);
    expect(root.querySelector('[data-testid=story-close]')?.hidden).toBe(true);
    dispatchKey(win, 'Escape');
    dispatchClick(doc, body);
    part.close();
    expect(root.hidden).toBe(false);
    expect(part.isMustAnswer()).toBe(true);

    part.update(makeState({ conversation: { lines, choices: [], mustAnswer: true } }));
    expect(part.isMustAnswer()).toBe(false);
    expect(root.querySelector('[data-testid=story-close]')?.hidden).toBe(false);
    dispatchKey(win, 'Escape');
    expect(root.hidden).toBe(true);
    expect(part.isMustAnswer()).toBe(false);
    part.dispose?.();
  });

  test('a note stands directly under its choice, and one for the whole question below them', () => {
    installDom();
    const part = createConversation(createUi(makeIntents()), makeIntents());
    const root = part.el as unknown as StubElement;
    part.update(
      makeState({
        conversation: {
          lines: [],
          choices: [
            { index: 0, text: 'Raise it.' },
            { index: 1, text: 'Do not swing.', note: 'This skips the fight.' },
          ],
          note: 'Your save is kept.',
        },
      }),
    );
    const box = root.querySelector('.story-choices');
    const text = (e: StubElement): string => e.textContent || e.children.map(text).join('');
    expect(box?.children.map(text)).toEqual([
      '[1]Raise it.',
      '[2]Do not swing.',
      'This skips the fight.',
      'Your save is kept.',
    ]);
    expect(box?.children[1]?.getAttribute('aria-describedby')).toBe(box?.children[2]?.getAttribute('id'));
    part.dispose?.();
  });

  test('a note that arrives while the talk is open appears, and the page stays', () => {
    installDom();
    const part = createConversation(createUi(makeIntents()), makeIntents());
    const root = part.el as unknown as StubElement;
    const lines = Array.from({ length: 6 }, (_, i) => ({ speaker: 'k04', line: `Line ${i + 1}.` }));
    const talk = (note?: string) =>
      makeState({ conversation: { lines, choices: [{ index: 0, text: 'No.', ...(note ? { note } : {}) }] } });
    part.update(talk());
    root.querySelector('[data-testid=story-continue]')?.click();
    expect(root.querySelector('.story-note')).toBeNull();
    part.update(talk('This skips the fight.'));
    expect(root.querySelector('.story-note')?.textContent).toBe('This skips the fight.');
    expect(root.querySelectorAll('.story-line').map((l) => l.textContent)).toEqual(['Line 5.', 'Line 6.']);
    part.dispose?.();
  });

  test('names the outpost of the hub and no outpost in the field', () => {
    installDom();
    const part = createConversation(createUi(makeIntents()), makeIntents());
    const root = part.el as unknown as StubElement;
    const conversation = { lines: [{ speaker: 'supervisor', line: 'Sign here.' }], choices: [] };
    const labels = ['OUTPOST-04', 'OUTPOST II', 'OUTPOST III', 'OUTPOST IV', 'OUTPOST V'];
    labels.forEach((label, depth) => {
      part.update(makeState({ scene: 'hub', depth, conversation }));
      expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toBe(
        `${label} // PHILIPPA MARROW`,
      );
      expect(root.getAttribute('aria-label')?.toUpperCase()).toBe(`${label} TRANSMISSION`);
    });
    part.update(makeState({ scene: 'tenement', depth: 2, conversation }));
    expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toBe('PHILIPPA MARROW');
    part.dispose?.();
  });

  test('Focused replies', () => {
    const { win } = installDom();
    const chosen: number[] = [];
    const sounds: string[] = [];
    const intents = makeIntents({
      chooseStory: (idx) => chosen.push(idx),
      uiSound: (s) => sounds.push(s),
    });
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;

    part.update(
      makeState({
        conversation: {
          lines: [],
          choices: [
            { index: 0, text: 'Alpha' },
            { index: 1, text: 'Beta' },
            { index: 2, text: 'Gamma' },
            { index: 4, text: 'Delta' },
          ],
        },
      }),
    );

    expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toBe('OUTPOST-04 // TRANSMISSION');

    // Click choice 1
    root.querySelector('[data-testid=story-choice-1]')?.click();
    expect(chosen).toEqual([1]);

    // Press keys '1'..'4' (mapped to choice.index values)
    const e1 = dispatchKey(win, '1');
    const e4 = dispatchKey(win, '4');
    const e5 = dispatchKey(win, '5');
    expect(e1.defaultPrevented).toBe(true);
    expect(e4.defaultPrevented).toBe(true);
    expect(e5.defaultPrevented).toBe(false);
    expect(chosen).toEqual([1, 0]);
    expect(root.querySelectorAll('.story-choice')).toHaveLength(1);
    dispatchKey(win, '1');
    expect(chosen).toEqual([1, 0, 4]);
    expect(sounds.filter((s) => s === 'click')).toHaveLength(4);

    part.dispose?.();
  });

  test('dismisses cleanly on Escape, ESC button, and backdrop click without closing on inner clicks', () => {
    const { win, doc, body } = installDom();
    const chosen: number[] = [];
    const sounds: string[] = [];
    const intents = makeIntents({
      chooseStory: (idx) => chosen.push(idx),
      uiSound: (s) => sounds.push(s),
    });
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;

    const convA = {
      lines: [{ speaker: 'gaffer', line: 'Collimator aligned.' }],
      choices: [
        { index: 0, text: 'Confirm.' },
        { index: 1, text: 'Abort.' },
      ],
    };

    part.update(makeState({ conversation: convA }));
    expect(root.hidden).toBe(false);

    // Clicking inside the dialog does not dismiss it.
    const innerLine = root.querySelector('.story-line');
    dispatchClick(doc, innerLine);
    expect(root.hidden).toBe(false);

    // Escape dismisses and suppresses the same snapshot on re-render.
    const esc = dispatchKey(win, 'Escape');
    expect(esc.defaultPrevented).toBe(true);
    expect(root.hidden).toBe(true);
    expect(sounds).toContain('close');

    // Keys 1-4 are ignored while dismissed.
    dispatchKey(win, '1');
    expect(chosen).toEqual([]);

    // Re-updating with the exact same conversation keeps it dismissed.
    part.update(makeState({ conversation: convA }));
    expect(root.hidden).toBe(true);

    // A new conversation opens normally, and backdrop click dismisses it.
    part.update(
      makeState({
        conversation: {
          lines: [{ speaker: 'supervisor', line: 'Shift log closed.' }],
          choices: [],
        },
      }),
    );
    expect(root.hidden).toBe(false);

    dispatchClick(doc, body);
    expect(root.hidden).toBe(true);
    // 0-choice closing conversation notifies chooseStory(0) to clear StoryDirector.
    expect(chosen).toEqual([0]);

    // ESC close button also dismisses when open.
    part.update(
      makeState({
        conversation: {
          lines: [{ speaker: 'gate', line: 'Airlock armed.' }],
          choices: [{ index: 0, text: 'Hold.' }],
        },
      }),
    );
    expect(root.hidden).toBe(false);
    root.querySelector('[data-testid=story-close]')?.click();
    expect(root.hidden).toBe(true);

    part.dispose?.();
  });

  test.each([
    ['Escape', ({ win }) => void dispatchKey(win, 'Escape')],
    ['the close button', ({ root }) => root.querySelector('[data-testid=story-close]')?.click()],
    ['a click beside it to walk away', ({ doc, body }) => dispatchClick(doc, body)],
  ] satisfies [string, (dom: ReturnType<typeof installDom> & { root: StubElement }) => void][])(
    'a talk closed by %s before its last answer is reported once and comes back when asked for',
    (_name, close) => {
      const dom = installDom();
      const postponeStory = vi.fn();
      const intents = makeIntents({ postponeStory });
      const part = createConversation(createUi(intents), intents);
      const root = part.el as unknown as StubElement;
      const talk = { lines: [{ speaker: 'gate', line: 'Sign?' }], choices: [{ index: 0, text: 'Yes.' }] };
      part.update(makeState({ conversation: talk }));
      close({ ...dom, root });
      part.update(makeState({ conversation: talk }));
      expect(root.hidden).toBe(true);
      expect(postponeStory).toHaveBeenCalledTimes(1);
      part.update(makeState({ conversation: { ...talk, asked: 1 } }));
      expect(root.hidden).toBe(false);

      // Closing a talk that asks nothing more ends it.
      part.update(makeState({ conversation: { ...talk, choices: [] } }));
      expect(root.querySelector('[data-testid=story-close]')?.textContent).toContain('Continue');
      close({ ...dom, root });
      expect(postponeStory).toHaveBeenCalledTimes(1);
      part.dispose?.();
    },
  );

  test('runs subtle logarithmic GSAP reveal when enabled and bypasses under ?test=1 or reduced motion', () => {
    // 1. Live mode with reducedMotion = false triggers GSAP reveal once on open.
    installDom({ search: '', prefersReducedMotion: false });
    const fromToSpy = vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as gsap.core.Tween);
    vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});

    const part = createConversation(createUi(makeIntents()), makeIntents());
    part.update(
      makeState({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
        conversation: {
          lines: [{ speaker: 'merchant', line: 'Supply bay open.' }],
          choices: [{ index: 0, text: 'Inspect.' }],
        },
      }),
    );
    expect(fromToSpy.mock.calls.length).toBeGreaterThanOrEqual(1);
    const tweenVars = fromToSpy.mock.calls[0]?.[2] as { ease?: string } | undefined;
    expect(tweenVars?.ease).toBe('expo.out');

    // Updating the open conversation with new lines animates the new lines/choices smoothly.
    const callsAfterOpen = fromToSpy.mock.calls.length;
    part.update(
      makeState({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
        conversation: {
          lines: [{ speaker: 'merchant', line: 'Second line.' }],
          choices: [{ index: 0, text: 'Proceed.' }],
        },
      }),
    );
    expect(fromToSpy.mock.calls.length).toBeGreaterThan(callsAfterOpen);
    part.dispose?.();

    // 2. ?test=1 bypasses GSAP tweening.
    vi.restoreAllMocks();
    installDom({ search: '?test=1', prefersReducedMotion: false });
    const testSpy = vi.spyOn(gsap, 'fromTo');
    const testPart = createConversation(createUi(makeIntents()), makeIntents());
    testPart.update(
      makeState({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
        conversation: {
          lines: [{ speaker: 'merchant', line: 'Test mode.' }],
          choices: [{ index: 0, text: 'Acknowledge.' }],
        },
      }),
    );
    expect(testSpy).not.toHaveBeenCalled();
    testPart.dispose?.();

    // 3. prefers-reduced-motion: reduce bypasses GSAP tweening.
    vi.restoreAllMocks();
    installDom({ search: '', prefersReducedMotion: true });
    const osReducedSpy = vi.spyOn(gsap, 'fromTo');
    const reducedPart = createConversation(createUi(makeIntents()), makeIntents());
    reducedPart.update(
      makeState({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
        conversation: {
          lines: [{ speaker: 'supervisor', line: 'Telemetry quiet.' }],
          choices: [{ index: 0, text: 'Continue.' }],
        },
      }),
    );
    expect(osReducedSpy).not.toHaveBeenCalled();
    reducedPart.dispose?.();
  });
});

describe('Outpost-04 Hub I ambient operator bark fallback (hubAmbientBark)', () => {
  const HUB_STATIONS: readonly StationKind[] = [
    'merchant',
    'gaffer',
    'supervisor',
    'vending',
    'proptable',
    'dubbing',
    'gate',
  ];

  const FILM_SET_TERMS =
    /\b(film|cinema|director|script|stage\s*mark|slate|take\s+\d+|rehearsal|camera\s*crew|actor|understudy|greenroom|soundstage|episode|season|boom\s*mic)\b/i;

  test('produces deterministic hard sci-fi chatter per (station, seed) with zero film-set terms', () => {
    for (const station of HUB_STATIONS) {
      const a = hubAmbientBark(station, 42);
      const b = hubAmbientBark(station, 42);
      expect(a).toEqual(b);
      expect(a.speaker).toBe(station);
      expect(a.line.length).toBeGreaterThan(20);
      expect(a.line).not.toMatch(FILM_SET_TERMS);
    }

    // Different seeds vary the output deterministically.
    const samples = new Set<string>();
    for (let s = 1; s <= 12; s++) {
      const bark = hubAmbientBark('merchant', s);
      expect(bark.line).not.toMatch(FILM_SET_TERMS);
      samples.add(bark.line);
    }
    expect(samples.size).toBeGreaterThan(1);
  });
});

test('Dense dialogue', () => {
  installDom();
  const intents = makeIntents();
  const part = createConversation(createUi(intents), intents);
  const root = part.el as unknown as StubElement;
  const lines = ['a', 'b', 'c'].map((s) => ({ speaker: 'merchant', line: s.repeat(100) }));
  part.update(makeState({ conversation: { lines, choices: [] } }));
  expect(root.querySelectorAll('.story-line')).toHaveLength(1);
  root.querySelector('[data-testid=story-continue]')?.click();
  expect(root.querySelector('.story-line')?.textContent).toBe('b'.repeat(100));
  part.dispose?.();
});
