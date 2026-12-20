import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  animateConversationLines,
  animateDenialShake,
  animateDialogReveal,
  cancelDialogReveal,
} from '../../../src/engine/gsapUi';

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
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  x = 0;
  y = 0;
  opacity = 1;
  letterSpacing = '0.14em';
  private readonly styles = new Map<string, string>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string, className = '') {
    this.tagName = tag.toUpperCase();
    if (className) {
      for (const cls of className.split(/\s+/).filter(Boolean)) {
        this.classList.toggle(cls, true);
      }
    }
  }

  append(...nodes: StubElement[]): void {
    for (const n of nodes) {
      n.parentElement = this;
      this.children.push(n);
    }
  }

  closest(selector: string): StubElement | null {
    const classes = selector
      .split('.')
      .map((s) => s.trim())
      .filter(Boolean);
    let cur: StubElement | null = this;
    while (cur) {
      if (classes.length > 0 && classes.every((c) => cur?.classList.contains(c))) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector === '.menu-buttons > button') {
          if (child.tagName === 'BUTTON' && child.parentElement?.classList.contains('menu-buttons')) {
            out.push(child);
          }
        } else if (selector.startsWith('.')) {
          const cls = selector.slice(1);
          if (child.classList.contains(cls)) out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installDom(
  opts: { search?: string; prefersReducedMotion?: boolean; hudReducedMotion?: boolean } = {},
) {
  const body = new StubElement('body');
  const hud = new StubElement('div', opts.hudReducedMotion ? 'hud reduced-motion' : 'hud');
  body.append(hud);

  const win = {
    location: { search: opts.search ?? '' },
    matchMedia: (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? Boolean(opts.prefersReducedMotion) : false,
    }),
  };
  const doc = {
    body,
    querySelector: (selector: string) => (selector === '.hud.reduced-motion' ? hud.closest(selector) : null),
    querySelectorAll: () => [],
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { win, doc, body, hud };
}

function buildDialogFixture(hud: StubElement) {
  const dlg = new StubElement('section', 'dlg');
  const title = new StubElement('h2', 'dlg-title');
  const menu = new StubElement('div', 'menu-buttons');
  const btnA = new StubElement('button', 'btn');
  const btnB = new StubElement('button', 'btn');
  menu.append(btnA, btnB);
  dlg.append(title, menu);
  hud.append(dlg);
  return { dlg, title, btnA, btnB };
}

function buildConversationFixture(hud: StubElement) {
  const dlg = new StubElement('section', 'story-dlg');
  const line1 = new StubElement('p', 'story-line');
  const line2 = new StubElement('p', 'story-line');
  const choice1 = new StubElement('button', 'story-choice');
  const choice2 = new StubElement('button', 'story-choice');
  dlg.append(line1, line2, choice1, choice2);
  hud.append(dlg);
  return { dlg, line1, line2, choice1, choice2 };
}

afterEach(() => {
  gsap.globalTimeline.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('gsapUi reveals (animateDialogReveal, cancelDialogReveal, animateConversationLines)', () => {
  test('animateDialogReveal uses 160-240 ms expo.out tweens and kills prior tweens per element', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const { dlg, title, btnA, btnB } = buildDialogFixture(hud);

    const killSpy = vi.spyOn(gsap, 'killTweensOf');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    animateDialogReveal(dlg as unknown as HTMLElement);

    expect(fromToSpy).toHaveBeenCalledTimes(3);
    for (const call of fromToSpy.mock.calls) {
      const toVars = call[2] as { duration?: number; ease?: string };
      expect(toVars.duration).toBeGreaterThanOrEqual(0.16);
      expect(toVars.duration).toBeLessThanOrEqual(0.24);
      expect(toVars.ease).toBe('expo.out');
    }

    const firstDlgTweens = gsap.getTweensOf(dlg);
    const firstTitleTweens = gsap.getTweensOf(title);
    const firstBtnTweens = gsap.getTweensOf(btnA);
    expect(firstDlgTweens).toHaveLength(1);
    expect(firstTitleTweens).toHaveLength(1);
    expect(firstBtnTweens).toHaveLength(1);

    // Rapid reopen must kill each target's prior tween before starting fresh tweens.
    killSpy.mockClear();
    animateDialogReveal(dlg as unknown as HTMLElement);

    expect(killSpy).toHaveBeenCalledWith(dlg);
    expect(killSpy).toHaveBeenCalledWith(title);
    expect(killSpy).toHaveBeenCalledWith(btnA);
    expect(killSpy).toHaveBeenCalledWith(btnB);

    const nextDlgTweens = gsap.getTweensOf(dlg);
    expect(nextDlgTweens).toHaveLength(1);
    expect(nextDlgTweens[0]).not.toBe(firstDlgTweens[0]);
    expect(gsap.getTweensOf(title)).toHaveLength(1);
    expect(gsap.getTweensOf(btnA)).toHaveLength(1);
  });

  test('cancelDialogReveal kills active reveal & conversation tweens and clears inline properties', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const { dlg, title, btnA } = buildDialogFixture(hud);
    const line = new StubElement('p', 'story-line');
    const choice = new StubElement('button', 'story-choice');
    dlg.append(line, choice);

    dlg.style.setProperty('opacity', '0.4');
    dlg.style.setProperty('transform', 'translateY(6px)');
    title.style.setProperty('letter-spacing', '0.26em');

    animateDialogReveal(dlg as unknown as HTMLElement);
    animateConversationLines(dlg as unknown as HTMLElement);

    expect(gsap.getTweensOf(dlg).length).toBeGreaterThan(0);
    expect(gsap.getTweensOf(line).length).toBeGreaterThan(0);
    expect(gsap.getTweensOf(choice).length).toBeGreaterThan(0);

    cancelDialogReveal(dlg as unknown as HTMLElement);

    expect(gsap.getTweensOf(dlg)).toHaveLength(0);
    expect(gsap.getTweensOf(title)).toHaveLength(0);
    expect(gsap.getTweensOf(btnA)).toHaveLength(0);
    expect(gsap.getTweensOf(line)).toHaveLength(0);
    expect(gsap.getTweensOf(choice)).toHaveLength(0);
    expect(dlg.style.getPropertyValue('opacity')).toBe('');
    expect(dlg.style.getPropertyValue('transform')).toBe('');
    expect(title.style.getPropertyValue('letter-spacing')).toBe('');
  });

  test('animateConversationLines uses 160-240 ms expo.out tweens and kills prior tweens on rapid update', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const { dlg, line1, line2, choice1, choice2 } = buildConversationFixture(hud);

    const killSpy = vi.spyOn(gsap, 'killTweensOf');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    animateConversationLines(dlg as unknown as HTMLElement);

    expect(fromToSpy).toHaveBeenCalledTimes(2);
    for (const call of fromToSpy.mock.calls) {
      const toVars = call[2] as { duration?: number; ease?: string };
      expect(toVars.duration).toBeGreaterThanOrEqual(0.16);
      expect(toVars.duration).toBeLessThanOrEqual(0.24);
      expect(toVars.ease).toBe('expo.out');
    }

    const firstLineTween = gsap.getTweensOf(line1)[0];
    const firstChoiceTween = gsap.getTweensOf(choice1)[0];
    expect(firstLineTween).toBeDefined();
    expect(firstChoiceTween).toBeDefined();

    killSpy.mockClear();
    animateConversationLines(dlg as unknown as HTMLElement);

    expect(killSpy).toHaveBeenCalledWith(line1);
    expect(killSpy).toHaveBeenCalledWith(line2);
    expect(killSpy).toHaveBeenCalledWith(choice1);
    expect(killSpy).toHaveBeenCalledWith(choice2);
    expect(gsap.getTweensOf(line1)).toHaveLength(1);
    expect(gsap.getTweensOf(line1)[0]).not.toBe(firstLineTween);
    expect(gsap.getTweensOf(choice1)).toHaveLength(1);
    expect(gsap.getTweensOf(choice1)[0]).not.toBe(firstChoiceTween);
  });

  test('reveals bypass GSAP in ?test=1, OS reduced motion, and .hud.reduced-motion', () => {
    for (const opts of [
      { search: '?test=1', prefersReducedMotion: false, hudReducedMotion: false },
      { search: '', prefersReducedMotion: true, hudReducedMotion: false },
      { search: '', prefersReducedMotion: false, hudReducedMotion: true },
    ]) {
      const { hud } = installDom(opts);
      const { dlg } = buildDialogFixture(hud);
      const { dlg: convDlg } = buildConversationFixture(hud);
      const fromToSpy = vi.spyOn(gsap, 'fromTo');

      animateDialogReveal(dlg as unknown as HTMLElement);
      animateConversationLines(convDlg as unknown as HTMLElement);

      expect(fromToSpy).not.toHaveBeenCalled();
      expect(gsap.getTweensOf(dlg)).toHaveLength(0);
      expect(gsap.getTweensOf(convDlg)).toHaveLength(0);
      vi.restoreAllMocks();
    }
  });
});

describe('animateDenialShake', () => {
  test('drives a crisp <= 180 ms horizontal shake returning cleanly to x = 0 and cancels prior shakes', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const btn = new StubElement('button', 'btn');
    hud.append(btn);

    const killSpy = vi.spyOn(gsap, 'killTweensOf');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    animateDenialShake(btn as unknown as HTMLElement);

    expect(fromToSpy).toHaveBeenCalledTimes(1);
    const toVars = fromToSpy.mock.calls[0]?.[2] as { duration?: number } | undefined;
    expect(toVars?.duration).toBeDefined();
    expect(toVars?.duration ?? 999).toBeLessThanOrEqual(0.18);

    const tweens = gsap.getTweensOf(btn);
    expect(tweens).toHaveLength(1);
    const shakeTween = tweens[0];
    expect(shakeTween).toBeDefined();
    if (!shakeTween) throw new Error('Expected active denial shake tween');
    expect(shakeTween.duration()).toBeLessThanOrEqual(0.18);

    const samples: number[] = [];
    for (const p of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      shakeTween.progress(p);
      samples.push(btn.x);
    }
    expect(samples[0]).toBe(0);
    expect(samples.some((x) => x < 0)).toBe(true);
    expect(samples.some((x) => x > 0)).toBe(true);
    for (const x of samples) {
      expect(Math.abs(x)).toBeLessThanOrEqual(4);
    }
    expect(samples[samples.length - 1]).toBe(0);

    // Rapid second denial cancels the first shake cleanly.
    killSpy.mockClear();
    animateDenialShake(btn as unknown as HTMLElement);
    expect(killSpy).toHaveBeenCalledWith(btn);
    const nextTweens = gsap.getTweensOf(btn);
    expect(nextTweens).toHaveLength(1);
    expect(nextTweens[0]).not.toBe(shakeTween);
  });

  test('is an instant no-op when ?test=1 or reduced motion is active', () => {
    for (const opts of [
      { search: '?test=1', prefersReducedMotion: false, hudReducedMotion: false },
      { search: '', prefersReducedMotion: true, hudReducedMotion: false },
      { search: '', prefersReducedMotion: false, hudReducedMotion: true },
    ]) {
      const { hud } = installDom(opts);
      const btn = new StubElement('button', 'btn');
      hud.append(btn);
      const fromToSpy = vi.spyOn(gsap, 'fromTo');

      animateDenialShake(btn as unknown as HTMLElement);

      expect(fromToSpy).not.toHaveBeenCalled();
      expect(gsap.getTweensOf(btn)).toHaveLength(0);
      expect(btn.x).toBe(0);
      vi.restoreAllMocks();
    }
  });
});
