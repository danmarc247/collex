import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { animateConversationLines, cancelConversationLines } from '../../../src/engine/gsapUi';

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

describe('gsapUi conversation reveals', () => {
  test('cancelConversationLines ends running reveals and clears inline properties', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const { dlg, line1, choice1 } = buildConversationFixture(hud);
    line1.style.setProperty('opacity', '0.4');
    line1.style.setProperty('transform', 'translateY(6px)');

    animateConversationLines(dlg as unknown as HTMLElement);
    expect(gsap.getTweensOf(line1).length).toBeGreaterThan(0);
    expect(gsap.getTweensOf(choice1).length).toBeGreaterThan(0);

    cancelConversationLines(dlg as unknown as HTMLElement);
    expect(gsap.getTweensOf(line1)).toHaveLength(0);
    expect(gsap.getTweensOf(choice1)).toHaveLength(0);
    expect(line1.style.getPropertyValue('opacity')).toBe('');
    expect(line1.style.getPropertyValue('transform')).toBe('');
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
      const { dlg: convDlg } = buildConversationFixture(hud);
      const fromToSpy = vi.spyOn(gsap, 'fromTo');

      animateConversationLines(convDlg as unknown as HTMLElement);

      expect(fromToSpy).not.toHaveBeenCalled();
      expect(gsap.getTweensOf(convDlg)).toHaveLength(0);
      vi.restoreAllMocks();
    }
  });
});
