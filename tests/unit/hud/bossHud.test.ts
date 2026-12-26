import { afterEach, describe, expect, test, vi } from 'vitest';
import { createBossHud } from '../../../src/game/hud/bossHud';
import { type BossHudState, UNNAMED_BOSS_NAME } from '../../../src/game/hud/bossHudState';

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

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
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

function installDom(withHead = true) {
  const head = withHead ? new StubElement('head') : undefined;
  const body = new StubElement('body');
  const doc = {
    head,
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelectorAll: (selector: string) => body.querySelectorAll(selector),
  };
  vi.stubGlobal('document', doc);
  return { doc, head, body };
}

function makeBossSnap(patch: Partial<BossHudState> = {}): BossHudState {
  return {
    id: 'corroded_noir',
    name: UNNAMED_BOSS_NAME,
    level: 13,
    active: false,
    defeated: false,
    hp: 1000,
    maxHp: 1000,
    phase: 0,
    status: 'dormant',
    staggerGauge: 0,
    staggered: false,
    enraged: false,
    ...patch,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Sector 01 Boss HUD component (src/game/hud/bossHud.ts)', () => {
  test('mounts hidden banner, injects scoped Swiss-brutalist CSS once with >= 12px typography floor', () => {
    const { head, body } = installDom(true);
    const root = body as unknown as HTMLElement;

    const hudA = createBossHud(root);
    const hudB = createBossHud(root);

    const el = hudA.el as unknown as StubElement;
    expect(body.children).toContain(el);
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.getPropertyValue('display')).toBe('none');
    expect(el.querySelector('[data-testid=boss-hud-name]')?.textContent).toBe(UNNAMED_BOSS_NAME);

    // Scoped <style> injected once into document.head (never duplicated or inside el).
    const styles = head?.querySelectorAll('[data-testid=boss-hud-style]') ?? [];
    expect(styles).toHaveLength(1);
    expect(el.querySelectorAll('style')).toHaveLength(0);

    const cssText = styles[0]?.textContent ?? '';
    expect(cssText).toContain('border: 1px solid');
    const fontSizes = [...cssText.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const px of fontSizes) {
      expect(px).toBeGreaterThanOrEqual(12);
    }

    hudA.dispose();
    // Style remains while hudB is mounted, and cleans up after hudB disposes.
    expect(head?.querySelectorAll('[data-testid=boss-hud-style]') ?? []).toHaveLength(1);
    hudB.dispose();
    expect(head?.querySelectorAll('[data-testid=boss-hud-style]') ?? []).toHaveLength(0);
  });

  test('falls back to mounting scoped style on root when document.head is unavailable', () => {
    const { body } = installDom(false);
    const hud = createBossHud(body as unknown as HTMLElement);
    expect(body.querySelectorAll('[data-testid=boss-hud-style]')).toHaveLength(1);
    expect(body.querySelectorAll('[data-testid=boss-hud]')).toHaveLength(1);
    hud.dispose();
    expect(body.querySelectorAll('[data-testid=boss-hud]')).toHaveLength(0);
  });

  test('shows and hides cleanly based on active && !defeated and imperative setVisible(on)', () => {
    const { body } = installDom();
    const hud = createBossHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    // Dormant -> stays hidden.
    hud.update(makeBossSnap({ active: false, defeated: false, phase: 0, status: 'dormant' }));
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');

    // Active & not defeated -> visible.
    hud.update(makeBossSnap({ active: true, defeated: false, phase: 1, status: 'idle', hp: 1000 }));
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-visible')).toBe('true');
    expect(el.getAttribute('aria-hidden')).toBe('false');
    expect(el.style.getPropertyValue('display')).toBe('flex');

    // Imperative setVisible(false) / setVisible(true).
    hud.setVisible(false);
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    hud.setVisible(true);
    expect(el.hidden).toBe(false);

    // Defeated -> hidden (even if active flag were stale-true).
    hud.update(makeBossSnap({ active: true, defeated: true, hp: 0, status: 'defeated' }));
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    expect(el.querySelector('[data-testid=boss-hud-hp-value]')?.textContent).toBe('0 / 1000');

    // Null / undefined snapshot -> hidden safely.
    hud.setVisible(true);
    hud.update(null);
    expect(el.hidden).toBe(true);
    hud.update(undefined);
    expect(el.hidden).toBe(true);

    hud.dispose();
  });

  test('renders HP bar, numeric readout, stagger gauge, status tags, and 3 phase pips', () => {
    const { body } = installDom();
    const hud = createBossHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    const status = () => el.querySelector('[data-testid=boss-hud-status]')?.textContent;
    const hpText = () => el.querySelector('[data-testid=boss-hud-hp-value]')?.textContent;
    const hpFillTransform = () =>
      el.querySelector('[data-testid=boss-hud-hp-fill]')?.style.getPropertyValue('transform');
    const staggerText = () => el.querySelector('[data-testid=boss-hud-stagger-value]')?.textContent;
    const staggerFillTransform = () =>
      el.querySelector('[data-testid=boss-hud-stagger-fill]')?.style.getPropertyValue('transform');
    const pip = (n: 1 | 2 | 3) => el.querySelector(`[data-testid=boss-hud-pip-${n}]`);

    // Intro (phase 0).
    hud.update(makeBossSnap({ active: true, phase: 0, status: 'intro', hp: 1000, maxHp: 1000 }));
    expect(status()).toBe('INTRO');
    expect(pip(1)?.getAttribute('data-active')).toBe('false');
    expect(pip(2)?.getAttribute('data-active')).toBe('false');
    expect(pip(3)?.getAttribute('data-active')).toBe('false');

    // Phase 1 with partial HP & stagger gain.
    hud.update(
      makeBossSnap({
        active: true,
        phase: 1,
        status: 'windup',
        hp: 750,
        maxHp: 1000,
        staggerGauge: 40,
      }),
    );
    expect(status()).toBe('PHASE 1');
    expect(hpText()).toBe('750 / 1000');
    expect(hpFillTransform()).toBe('scaleX(0.75)');
    expect(staggerText()).toBe('40 / 100');
    expect(staggerFillTransform()).toBe('scaleX(0.4)');
    expect(pip(1)?.getAttribute('data-active')).toBe('true');
    expect(pip(1)?.getAttribute('aria-current')).toBe('step');
    expect(pip(2)?.getAttribute('data-active')).toBe('false');
    expect(pip(3)?.getAttribute('data-active')).toBe('false');

    // Phase 2 highlights pip 2 and marks pip 1 passed.
    hud.update(
      makeBossSnap({
        active: true,
        phase: 2,
        status: 'active',
        hp: 649,
        maxHp: 1000,
        staggerGauge: 65,
      }),
    );
    expect(status()).toBe('PHASE 2');
    expect(hpText()).toBe('649 / 1000');
    expect(hpFillTransform()).toBe('scaleX(0.649)');
    expect(pip(1)?.getAttribute('data-active')).toBe('false');
    expect(pip(1)?.getAttribute('data-passed')).toBe('true');
    expect(pip(2)?.getAttribute('data-active')).toBe('true');
    expect(pip(2)?.getAttribute('aria-current')).toBe('step');
    expect(pip(3)?.getAttribute('data-active')).toBe('false');

    // Staggered window overrides status tag to STAGGERED ; the label promises no damage bonus, the fight has none.
    hud.update(
      makeBossSnap({
        active: true,
        phase: 2,
        status: 'staggered',
        staggered: true,
        staggerGauge: 100,
        hp: 500,
        maxHp: 1000,
      }),
    );
    expect(status()).toBe('STAGGERED');
    expect(el.classList.contains('is-staggered')).toBe(true);
    expect(staggerText()).toBe('100 / 100');
    expect(staggerFillTransform()).toBe('scaleX(1)');
    expect(el.querySelector('[data-testid=boss-hud-stagger-label]')?.textContent).toBe('STAGGER');

    // Phase 3 non-enraged vs enraged.
    hud.update(
      makeBossSnap({
        active: true,
        phase: 3,
        status: 'idle',
        enraged: false,
        staggered: false,
        staggerGauge: 15,
        hp: 250,
        maxHp: 1000,
      }),
    );
    expect(status()).toBe('PHASE 3');
    expect(pip(3)?.getAttribute('data-active')).toBe('true');
    expect(pip(2)?.getAttribute('data-passed')).toBe('true');

    hud.update(
      makeBossSnap({
        active: true,
        phase: 3,
        status: 'active',
        enraged: true,
        staggered: false,
        staggerGauge: 15,
        hp: 250,
        maxHp: 1000,
      }),
    );
    expect(status()).toBe('ENRAGED');
    expect(el.classList.contains('is-enraged')).toBe(true);
    expect(pip(3)?.getAttribute('data-active')).toBe('true');

    // Direct boss slice input is also accepted and clamped cleanly.
    hud.update({
      ...makeBossSnap(),
      active: true,
      phase: 1,
      hp: 1400,
      maxHp: 1000,
      staggerGauge: -10,
    });
    expect(hpText()).toBe('1000 / 1000');
    expect(hpFillTransform()).toBe('scaleX(1)');
    expect(staggerText()).toBe('0 / 100');
    expect(staggerFillTransform()).toBe('scaleX(0)');

    hud.dispose();
  });

  test('shows the level of the boss in the colour of its distance to the level of the player', () => {
    const { body } = installDom(true);
    const hud = createBossHud(body as unknown as HTMLElement);
    const level = (hud.el as unknown as StubElement).querySelector('[data-testid=boss-hud-level]');
    hud.update(makeBossSnap({ active: true, level: 7 }), 7);
    expect(level?.textContent).toBe('LV 07');
    expect(level?.getAttribute('data-threat-band')).toBe('even');
    hud.update(makeBossSnap({ active: true, level: 13 }), 10);
    expect(level?.textContent).toBe('LV 13');
    expect(level?.getAttribute('data-threat-band')).toBe('danger');
    hud.dispose();
  });

  test('calls after dispose do nothing', () => {
    const { body } = installDom();
    const hud = createBossHud(body as unknown as HTMLElement);
    hud.dispose();
    expect(() => hud.update(makeBossSnap({ active: true }))).not.toThrow();
    expect(() => hud.setVisible(true)).not.toThrow();
    expect(() => hud.dispose()).not.toThrow();
  });
});
