import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  ORBITAL_GLITCH_PALETTE,
  ORBITAL_GLITCH_PROFILES,
  ORBITAL_GLITCH_VARIANTS,
} from '../../../src/engine/orbitalGlitchVariants';
import { createOrbitalTransitionOverlay } from '../../../src/game/overlays/orbitalTransitionOverlay';

const BANNED_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re)|gaffer|neon|arcade)\b/i;

const APPROVED_PALETTE_SET = new Set<string>([
  ORBITAL_GLITCH_PALETTE.voidBlack,
  ORBITAL_GLITCH_PALETTE.industrialCyan,
  ORBITAL_GLITCH_PALETTE.crimsonPulse,
  ORBITAL_GLITCH_PALETTE.sodiumAmber,
  ORBITAL_GLITCH_PALETTE.ultraviolet,
  ORBITAL_GLITCH_PALETTE.monochromeWhite,
]);

class StubClassList {
  private set = new Set<string>();
  constructor(private readonly onSync: (cls: string) => void) {}

  syncFromString(cls: string): void {
    this.set = new Set(cls.split(/\s+/).filter(Boolean));
  }

  add(...tokens: string[]): void {
    for (const t of tokens) if (t) this.set.add(t);
    this.onSync(this.toString());
  }

  remove(...tokens: string[]): void {
    for (const t of tokens) this.set.delete(t);
    this.onSync(this.toString());
  }

  contains(token: string): boolean {
    return this.set.has(token);
  }

  toString(): string {
    return Array.from(this.set).join(' ');
  }
}

interface StubDoc {
  body: StubElement;
  createElement(tag: string): StubElement;
  querySelector(sel: string): StubElement | null;
  querySelectorAll(sel: string): StubElement[];
}

function createCanvasCtxStub() {
  const colorsUsed = new Set<string>();
  let fillStyleVal = '';
  let strokeStyleVal = '';
  const ops: string[] = [];

  const ctx = {
    get fillStyle(): string {
      return fillStyleVal;
    },
    set fillStyle(v: string) {
      fillStyleVal = v;
      if (v) colorsUsed.add(v);
    },
    get strokeStyle(): string {
      return strokeStyleVal;
    },
    set strokeStyle(v: string) {
      strokeStyleVal = v;
      if (v) colorsUsed.add(v);
    },
    lineWidth: 1,
    globalAlpha: 1,
    clearRect: vi.fn(() => ops.push('clearRect')),
    fillRect: vi.fn(() => ops.push('fillRect')),
    beginPath: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(() => ops.push('stroke')),
    fill: vi.fn(() => ops.push('fill')),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
  };

  return { ctx, ops, colorsUsed };
}

class StubElement {
  readonly tagName: string;
  readonly children: StubElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> & {
    setProperty: (p: string, v: string) => void;
    getPropertyValue: (p: string) => string;
    removeProperty: (p: string) => void;
  };
  readonly classList: StubClassList;
  parentNode: StubElement | null = null;
  hidden = false;
  width = 0;
  height = 0;
  private _className = '';
  private _text = '';

  constructor(
    tag: string,
    private readonly doc: StubDoc,
    private readonly ctxStub?: ReturnType<typeof createCanvasCtxStub>['ctx'],
  ) {
    this.tagName = tag.toUpperCase();
    const styleStore: Record<string, string> = {};
    this.style = Object.assign(styleStore, {
      setProperty: (p: string, v: string) => {
        styleStore[p] = v;
      },
      getPropertyValue: (p: string) => styleStore[p] ?? '',
      removeProperty: (p: string) => {
        delete styleStore[p];
      },
    });
    this.classList = new StubClassList((cls) => {
      this._className = cls;
    });
  }

  get className(): string {
    return this._className;
  }

  set className(v: string) {
    this._className = v;
    this.classList.syncFromString(v);
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this.children.map((c) => c.textContent).join('');
  }

  set textContent(v: string) {
    this._text = v;
    this.children.length = 0;
  }

  get isConnected(): boolean {
    let cur: StubElement | null = this;
    while (cur) {
      if (cur === this.doc.body) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') this.className = value;
    if (name === 'hidden') this.hidden = true;
    if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
      this.dataset[camel] = value;
    }
  }

  getAttribute(name: string): string | null {
    if (name === 'class') return this._className || null;
    return this.attrs.get(name) ?? null;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        const span = this.doc.createElement('span');
        span.textContent = node;
        this.append(span);
      } else {
        node.remove();
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  getContext(kind: string): unknown {
    if (this.tagName === 'CANVAS' && kind === '2d') {
      return this.ctxStub ?? null;
    }
    return null;
  }

  closest(sel: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, sel)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(sel: string): StubElement | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }

  querySelectorAll(sel: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (node: StubElement) => {
      for (const child of node.children) {
        if (matchesSimpleSelector(child, sel)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimpleSelector(el: StubElement, sel: string): boolean {
  const testidMatch = sel.match(/^\[data-testid=(?:"([^"]+)"|([^\]]+))\]$/);
  if (testidMatch) return el.getAttribute('data-testid') === (testidMatch[1] ?? testidMatch[2]);
  if (sel.startsWith('.')) {
    const classes = sel.slice(1).split('.');
    return classes.every((c) => el.classList.contains(c));
  }
  return false;
}

function installDom(opts: { search?: string; reducedMotion?: boolean } = {}) {
  const canvasCtx = createCanvasCtxStub();
  const windowListeners = new Map<string, Set<(...args: unknown[]) => void>>();
  let doc!: StubDoc;
  const body = new StubElement('body', {
    get body() {
      return body;
    },
    createElement: (tag: string) => new StubElement(tag, doc, canvasCtx.ctx),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  });
  doc = {
    body,
    createElement: (tag: string) => new StubElement(tag, doc, canvasCtx.ctx),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  };

  let nextRafId = 1;
  const rafQueue = new Map<number, FrameRequestCallback>();
  const raf = vi.fn((cb: FrameRequestCallback) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  });
  const caf = vi.fn((id: number) => {
    rafQueue.delete(id);
  });

  let nowValue = 1000;
  const perfNow = vi.fn(() => nowValue);

  const win = {
    location: { search: opts.search ?? '' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    matchMedia: (query: string) => ({
      matches: Boolean(opts.reducedMotion) && query.includes('prefers-reduced-motion'),
    }),
    addEventListener: (type: string, fn: (...args: unknown[]) => void, options?: AddEventListenerOptions) => {
      if (options?.signal?.aborted) return;
      let set = windowListeners.get(type);
      if (!set) {
        set = new Set();
        windowListeners.set(type, set);
      }
      set.add(fn);
      options?.signal?.addEventListener('abort', () => set.delete(fn), { once: true });
    },
    removeEventListener: (type: string, fn: (...args: unknown[]) => void) => {
      windowListeners.get(type)?.delete(fn);
    },
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);
  vi.stubGlobal('performance', { now: perfNow });

  const stepRaf = (advanceMs: number) => {
    nowValue += advanceMs;
    const entries = Array.from(rafQueue.entries());
    rafQueue.clear();
    for (const [, cb] of entries) cb(nowValue);
  };

  return { doc, body, raf, caf, rafQueue, stepRaf, windowListeners, canvasCtx };
}

describe('Orbital Glitch Transition Overlay', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('mounts viewport overlay with pointer-events: none, z-index: 95, and toggles label cleanly', () => {
    const { body } = installDom();
    const root = body;
    const overlay = createOrbitalTransitionOverlay(root as unknown as HTMLElement);

    expect(overlay.el.style.pointerEvents).toBe('none');
    expect(overlay.el.style.zIndex).toBe('95');
    expect(overlay.el.hidden).toBe(true);
    expect(overlay.isPlaying()).toBe(false);
    expect(overlay.lastVariantId()).toBeUndefined();

    overlay.play({ seed: 42, durationMs: 400, label: 'OUTPOST-04 // HUB' });
    expect(overlay.isPlaying()).toBe(true);
    expect(overlay.el.hidden).toBe(false);
    expect(overlay.el.style.display).toBe('block');

    const labelEl = (overlay.el as unknown as StubElement).querySelector(
      '[data-testid=orbital-transition-label]',
    );
    expect(labelEl?.hidden).toBe(false);
    expect(labelEl?.textContent).toBe('OUTPOST-04 // HUB');

    overlay.stop();
    expect(overlay.isPlaying()).toBe(false);
    expect(overlay.el.hidden).toBe(true);
    expect(labelEl?.hidden).toBe(true);
    expect(labelEl?.textContent).toBe('');

    overlay.play({ seed: 42, durationMs: 400 });
    expect(labelEl?.hidden).toBe(true);
    overlay.dispose();
  });

  test('the opening signal is already legible before the shortest burst vanishes', () => {
    const { stepRaf } = installDom();
    const overlay = createOrbitalTransitionOverlay();
    overlay.play({ durationMs: 3000 });
    stepRaf(130);
    expect(overlay.el.style.opacity).toBe('1');
    overlay.dispose();
  });

  test('the whole effect including its label fades in and out', () => {
    const { stepRaf } = installDom();
    const overlay = createOrbitalTransitionOverlay();
    overlay.play({ durationMs: 1000, label: 'Zone 0' });
    expect(overlay.el.style.opacity).toBe('0');
    stepRaf(65);
    expect(Number(overlay.el.style.opacity)).toBeCloseTo(0.5);
    stepRaf(435);
    expect(overlay.el.style.opacity).toBe('1');
    stepRaf(360);
    expect(Number(overlay.el.style.opacity)).toBeCloseTo(0.5);
    stepRaf(140);
    expect(overlay.el.hidden).toBe(true);
    overlay.dispose();
  });

  test('plays deterministic CW/CCW non-repeating transitions across Hub and Sector entries', () => {
    const { stepRaf } = installDom();
    const runSequence = () => {
      const overlay = createOrbitalTransitionOverlay();
      const picks: Array<{ id: string | undefined; dir: string | null }> = [];
      const labels = [
        'OUTPOST-04 // HUB',
        'SECTOR // TENEMENT',
        'OUTPOST-04 // HUB',
        'SECTOR // FOUNDRY',
        'SECTOR // STACKS',
        'OUTPOST-04 // HUB',
      ];
      for (const label of labels) {
        overlay.play({ seed: 777, durationMs: 300, label });
        picks.push({
          id: overlay.lastVariantId(),
          dir: overlay.el.getAttribute('data-glitch-direction'),
        });
        stepRaf(150);
        stepRaf(180);
        expect(overlay.isPlaying()).toBe(false);
      }
      overlay.dispose();
      return picks;
    };

    const seqA = runSequence();
    const seqB = runSequence();
    expect(seqA).toEqual(seqB);

    let cw = 0;
    let ccw = 0;
    for (let i = 0; i < seqA.length; i++) {
      const cur = seqA[i];
      expect(cur?.id).toBeDefined();
      expect(ORBITAL_GLITCH_VARIANTS.some((v) => v.id === cur?.id)).toBe(true);
      if (cur?.dir === 'cw') cw++;
      else if (cur?.dir === 'ccw') ccw++;
      if (i > 0) {
        expect(cur?.id).not.toBe(seqA[i - 1]?.id);
      }
    }
    expect(cw).toBe(3);
    expect(ccw).toBe(3);
  });

  test('supports explicit variantId playback across all 14 CW/CCW variants and 8 glitch profiles using approved palette', () => {
    const { stepRaf, canvasCtx } = installDom();
    const overlay = createOrbitalTransitionOverlay();
    const seenProfiles = new Set<string>();

    for (const variant of ORBITAL_GLITCH_VARIANTS) {
      canvasCtx.ops.length = 0;
      canvasCtx.colorsUsed.clear();

      overlay.play({ variantId: variant.id, durationMs: 400, label: `PREVIEW // ${variant.id}` });
      expect(overlay.isPlaying()).toBe(true);
      expect(overlay.lastVariantId()).toBe(variant.id);
      expect(overlay.el.getAttribute('data-glitch-variant')).toBe(variant.id);
      expect(overlay.el.getAttribute('data-glitch-profile')).toBe(variant.glitchProfile);
      expect(overlay.el.getAttribute('data-glitch-direction')).toBe(variant.direction > 0 ? 'cw' : 'ccw');
      seenProfiles.add(variant.glitchProfile);

      // Step through peak, mid, and end frames.
      stepRaf(80);
      stepRaf(160);
      expect(canvasCtx.ops.length).toBeGreaterThan(0);
      for (const color of canvasCtx.colorsUsed) {
        expect(APPROVED_PALETTE_SET.has(color)).toBe(true);
      }

      stepRaf(200);
      expect(overlay.isPlaying()).toBe(false);
    }

    for (const profile of ORBITAL_GLITCH_PROFILES) {
      expect(seenProfiles.has(profile)).toBe(true);
    }

    // Auto play immediately following an explicit preview still avoids repeating lastVariantId.
    const explicitId = ORBITAL_GLITCH_VARIANTS[0]?.id;
    overlay.play({ variantId: explicitId, durationMs: 200 });
    expect(overlay.lastVariantId()).toBe(explicitId);
    overlay.play({ seed: 104729, durationMs: 200 });
    expect(overlay.lastVariantId()).not.toBe(explicitId);

    overlay.dispose();
  });

  test('bypasses immediately when ?test=1 or prefers-reduced-motion or .hud.reduced-motion is active', () => {
    for (const env of [
      { search: '?test=1', reducedMotion: false, hudClass: false },
      { search: '', reducedMotion: true, hudClass: false },
      { search: '', reducedMotion: false, hudClass: true },
    ]) {
      const { doc, body, raf, stepRaf } = installDom(env);
      if (env.hudClass) {
        const hud = doc.createElement('div');
        hud.className = 'hud reduced-motion';
        body.append(hud);
      }

      const overlay = createOrbitalTransitionOverlay();
      overlay.play({ seed: 7, durationMs: 400, label: 'OUTPOST-04 // HUB' });

      expect(overlay.isPlaying()).toBe(false);
      expect(overlay.lastVariantId()).toBeUndefined();
      expect(overlay.el.hidden).toBe(true);
      expect(raf).not.toHaveBeenCalled();

      stepRaf(100);
      expect(overlay.isPlaying()).toBe(false);
      overlay.dispose();
      vi.unstubAllGlobals();
    }
  });

  test('Reduce flashing: no glitch pattern is drawn, a running one stops, and it can be switched back', () => {
    const { raf } = installDom({ search: '', reducedMotion: false });
    const overlay = createOrbitalTransitionOverlay();
    overlay.setEnabled(false);
    overlay.play({ seed: 7, durationMs: 400, label: 'OUTPOST-04 // HUB' });
    expect(overlay.isPlaying()).toBe(false);
    expect(overlay.el.hidden).toBe(true);
    expect(raf).not.toHaveBeenCalled();
    overlay.setEnabled(true);
    overlay.play({ seed: 7, durationMs: 400 });
    expect(overlay.isPlaying()).toBe(true);
    overlay.setEnabled(false);
    expect(overlay.isPlaying()).toBe(false);
    overlay.dispose();
  });

  test('dispose cancels active rAF, removes resize listener, detaches DOM, and is idempotent', () => {
    const { body, caf, rafQueue, windowListeners } = installDom();
    const overlay = createOrbitalTransitionOverlay();

    expect(windowListeners.get('resize')?.size ?? 0).toBe(1);
    overlay.play({ seed: 19, durationMs: 500 });
    expect(overlay.isPlaying()).toBe(true);
    expect(rafQueue.size).toBe(1);
    expect(body.querySelectorAll('[data-testid=orbital-transition-overlay]')).toHaveLength(1);

    overlay.dispose();
    overlay.dispose();

    expect(overlay.isPlaying()).toBe(false);
    expect(caf).toHaveBeenCalled();
    expect(rafQueue.size).toBe(0);
    expect(windowListeners.get('resize')?.size ?? 0).toBe(0);
    expect(body.querySelectorAll('[data-testid=orbital-transition-overlay]')).toHaveLength(0);

    // Calling play after dispose is a safe no-op.
    overlay.play({ seed: 19, durationMs: 500 });
    expect(overlay.isPlaying()).toBe(false);
    expect(rafQueue.size).toBe(0);
  });

  test('game.ts wires orbitalTransition lifecycle and triggers on Hub entry and Sector travel, with zero banned terms', () => {
    const overlaySrc = readFileSync(
      resolve(import.meta.dirname, '../../../src/game/overlays/orbitalTransitionOverlay.ts'),
      'utf8',
    );
    expect(overlaySrc).not.toMatch(BANNED_TERMS);

    // The game loop lives in `game/` (`game/index.ts` together with its sibling modules).
    const root = resolve(import.meta.dirname, '../../../src/game');
    const modules = readdirSync(resolve(root, 'game'), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts'))
      .map((file) => `game/${file}`);
    const gameSrc = modules.map((file) => readFileSync(resolve(root, file), 'utf8')).join('\n');
    expect(gameSrc).toContain('createOrbitalTransitionOverlay');
    expect(gameSrc).toContain('testMode ? null : lazyTransition()');
    expect(gameSrc).toContain('orbitalTransition?.dispose()');
    expect(gameSrc).toContain('createZonePreloadOverlay(!testMode,');
    expect(gameSrc).toContain('zonePreload.dispose()');
    expect(gameSrc).toContain('overlay: orbitalTransition');
    expect(gameSrc).toContain('arrive()');
    expect(gameSrc).toContain('travel(placeLabel(saved.scene, saved.depth, sim.level.zoneId))');
    expect(gameSrc).toContain("if (e.type === 'level')");
    expect((gameSrc.match(/(orbitalTransition|overlay)\?\.play\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // Outpost arrival, saved scene, prologue and tutorial skip: all behind the loading screen.
    expect((gameSrc.match(/\bvoid travel\(/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
});
