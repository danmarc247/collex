import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createSkillBar, type SkillBarViewModel } from '../../../src/game/hud/skillBar';
import {
  createSkillLoadout,
  SKILL_DEFS,
  type SkillSlotIndex,
  syncGrantedSkills,
} from '../../../src/sim/systems/skills';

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
  private listeners = new Map<string, Set<() => void>>();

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

  addEventListener(type: string, cb: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: () => void): void {
    this.listeners.get(type)?.delete(cb);
  }

  dispatch(type: string): void {
    for (const cb of [...(this.listeners.get(type) ?? [])]) {
      cb();
    }
  }

  click(): void {
    this.dispatch('click');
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
        } else if (selector.startsWith('[role=')) {
          const role = selector.slice('[role='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('role') === role) out.push(child);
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

function slotBtn(el: StubElement, idx: SkillSlotIndex): StubElement {
  const btn = el.querySelector(`[data-testid=skill-slot-${idx}]`);
  if (!btn) throw new Error(`Missing skill slot ${idx}`);
  return btn;
}

function slotSweep(el: StubElement, idx: SkillSlotIndex): StubElement {
  const sweep = el.querySelector(`[data-testid=skill-sweep-${idx}]`);
  if (!sweep) throw new Error(`Missing skill sweep ${idx}`);
  return sweep;
}

function slotCharges(el: StubElement, idx: SkillSlotIndex): StubElement {
  const badge = el.querySelector(`[data-testid=skill-charges-${idx}]`);
  if (!badge) throw new Error(`Missing skill charges ${idx}`);
  return badge;
}

function slotTooltip(el: StubElement, idx: SkillSlotIndex): StubElement {
  const tip = el.querySelector(`[data-testid=skill-tooltip-${idx}]`);
  if (!tip) throw new Error(`Missing skill tooltip ${idx}`);
  return tip;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Item-Granted 1-2-3-4 Skill Bar HUD component (src/game/hud/skillBar.ts)', () => {
  test('is strictly read-only and never imports three or koota', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/hud/skillBar.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]three/);
    expect(source).not.toMatch(/from\s+['"]koota/);
  });

  test('renders 4 clickable slots with <kbd>1</kbd>..<kbd>4</kbd>, >= 12px typography floor, and scoped CSS', () => {
    const { head, body } = installDom(true);
    const barA = createSkillBar({ onActivate: vi.fn(), root: body as unknown as HTMLElement });
    const barB = createSkillBar({ onActivate: vi.fn(), root: body as unknown as HTMLElement });
    const el = barA.el as unknown as StubElement;

    const kbds = el.querySelectorAll('kbd');
    expect(kbds).toHaveLength(4);
    expect(kbds.map((k) => k.textContent)).toEqual(['1', '2', '3', '4']);

    for (const idx of [0, 1, 2, 3] as const) {
      const btn = slotBtn(el, idx);
      expect(btn.tagName).toBe('BUTTON');
      expect(btn.getAttribute('aria-disabled')).toBe('true');
      expect(btn.classList.contains('hb-empty')).toBe(true);
      expect(btn.classList.contains('hb-dim')).toBe(true);
      expect(el.querySelector(`[data-testid=skill-name-${idx}]`)?.textContent).toBe('EMPTY');
      expect(slotSweep(el, idx).hidden).toBe(true);
      expect(slotCharges(el, idx).hidden).toBe(true);
    }

    const styles = head?.querySelectorAll('[data-testid=skill-bar-style]') ?? [];
    expect(styles).toHaveLength(1);
    const cssText = styles[0]?.textContent ?? '';
    const fontSizes = [...cssText.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const px of fontSizes) {
      expect(px).toBeGreaterThanOrEqual(12);
    }

    barA.dispose();
    expect(head?.querySelectorAll('[data-testid=skill-bar-style]') ?? []).toHaveLength(1);
    barB.dispose();
    expect(head?.querySelectorAll('[data-testid=skill-bar-style]') ?? []).toHaveLength(0);
  });

  test('falls back to mounting scoped style on root when document.head is unavailable', () => {
    const { body } = installDom(false);
    const bar = createSkillBar({ onActivate: vi.fn(), root: body as unknown as HTMLElement });
    expect(body.querySelectorAll('[data-testid=skill-bar-style]')).toHaveLength(1);
    expect(body.querySelectorAll('[data-testid=skill-bar]')).toHaveLength(1);
    bar.dispose();
    expect(body.querySelectorAll('[data-testid=skill-bar-style]')).toHaveLength(0);
    expect(body.querySelectorAll('[data-testid=skill-bar]')).toHaveLength(0);
  });

  test('renders equipped skill name, cooldown fraction sweep, multi-charge badge, hb-dim, and granting tooltip', () => {
    installDom();
    const onActivate = vi.fn();
    const bar = createSkillBar({ onActivate });
    const el = bar.el as unknown as StubElement;

    const vm: SkillBarViewModel = {
      energy: 25,
      activeSlot: 3,
      slots: [
        {
          skillId: 'arc_discharge',
          sourceItemId: 101,
          sourceItemName: 'Arc-Baton Mk II',
          charges: 0,
          maxCharges: 1,
          cooldownPct: 0.5,
          energyCost: SKILL_DEFS.arc_discharge.energyCost,
        },
        {
          skillId: 'sodium_flare',
          sourceItemId: 102,
          sourceItemName: 'Amber Flash Lanyard',
          charges: 2,
          maxCharges: 2,
          cooldownPct: 0,
          energyCost: SKILL_DEFS.sodium_flare.energyCost,
        },
        {
          skillId: 'rail_overwatch',
          sourceItemId: 103,
          sourceItemName: 'K-04 Overwatch Rifle',
          charges: 1,
          maxCharges: 1,
          cooldownPct: 0,
          energyCost: SKILL_DEFS.rail_overwatch.energyCost, // 30 > energy 25
        },
        {
          skillId: 'void_shutter',
          sourceItemId: 104,
          sourceItemName: 'Blackout Shutter Lens',
          charges: 2,
          maxCharges: 3,
          cooldownPct: 0,
          energyCost: SKILL_DEFS.void_shutter.energyCost,
          phase: 'active',
        },
      ],
    };

    const vmBefore = structuredClone(vm);
    bar.update(vm);
    expect(vm).toEqual(vmBefore);

    // Slot 1 (index 0): on cooldown -> data-cooldown-pct, radial sweep, hb-dim
    const s0 = slotBtn(el, 0);
    expect(s0.getAttribute('aria-disabled')).toBeNull();
    expect(s0.classList.contains('hb-empty')).toBe(false);
    expect(s0.classList.contains('hb-dim')).toBe(true);
    expect(s0.classList.contains('is-cooldown')).toBe(true);
    expect(s0.getAttribute('data-cooldown-pct')).toBe('0.5');
    expect(el.querySelector('[data-testid=skill-name-0]')?.textContent).toBe('Arc Discharge');
    const sweep0 = slotSweep(el, 0);
    expect(sweep0.hidden).toBe(false);
    expect(sweep0.style.getPropertyValue('--cooldown-pct')).toBe('0.5');
    expect(sweep0.style.getPropertyValue('background')).toContain('conic-gradient(');
    expect(sweep0.style.getPropertyValue('background')).toContain('180deg');
    expect(slotCharges(el, 0).hidden).toBe(true);
    expect(s0.getAttribute('title')).toContain('Arc-Baton Mk II');
    expect(s0.getAttribute('aria-label')).toContain('Arc-Baton Mk II');
    expect(slotTooltip(el, 0).textContent).toContain('Arc-Baton Mk II');
    expect(s0.getAttribute('aria-describedby')).toBe(slotTooltip(el, 0).getAttribute('id'));

    // Slot 2 (index 1): ready multi-charge skill -> 2/2 badge, not dimmed
    const s1 = slotBtn(el, 1);
    expect(s1.classList.contains('hb-dim')).toBe(false);
    expect(s1.getAttribute('data-cooldown-pct')).toBe('0');
    expect(slotSweep(el, 1).hidden).toBe(true);
    expect(slotCharges(el, 1).hidden).toBe(false);
    expect(slotCharges(el, 1).textContent).toBe('2/2');
    expect(s1.getAttribute('title')).toContain('Amber Flash Lanyard');

    // Slot 3 (index 2): insufficient energy (25 < 30) -> hb-dim, no sweep
    const s2 = slotBtn(el, 2);
    expect(s2.classList.contains('hb-dim')).toBe(true);
    expect(s2.getAttribute('data-insufficient-energy')).toBe('true');
    expect(slotSweep(el, 2).hidden).toBe(true);
    expect(s2.getAttribute('title')).toContain('K-04 Overwatch Rifle');

    // Slot 4 (index 3): active 3-charge skill -> 2/3 badge, is-active class
    const s3 = slotBtn(el, 3);
    expect(s3.classList.contains('is-active')).toBe(true);
    expect(s3.classList.contains('hb-dim')).toBe(false);
    expect(slotCharges(el, 3).textContent).toBe('2/3');
    expect(slotTooltip(el, 3).textContent).toContain('Blackout Shutter Lens');

    bar.dispose();
  });

  test('emits onActivate(slotIndex) only for equipped slots and toggles tooltip visibility on focus/hover', () => {
    installDom();
    const onActivate = vi.fn();
    const bar = createSkillBar({ onActivate });
    const el = bar.el as unknown as StubElement;

    // Empty slot 0 click is ignored.
    slotBtn(el, 0).click();
    expect(onActivate).not.toHaveBeenCalled();

    bar.update({
      energy: 5,
      slots: [
        { skillId: 'arc_discharge', sourceItemName: 'Arc Baton', charges: 1, maxCharges: 1 },
        null,
        { skillId: 'sodium_flare', sourceItemName: 'Flare Rig', charges: 1, maxCharges: 2 },
        null,
      ],
    });

    // Equipped slots emit their index (even when hb-dim due to low energy so sim/audio can handle denial).
    slotBtn(el, 0).click();
    slotBtn(el, 1).click();
    slotBtn(el, 2).click();
    expect(onActivate.mock.calls).toEqual([[0], [2]]);

    // Focus and hover toggle tooltip visibility attribute.
    const tip0 = slotTooltip(el, 0);
    expect(tip0.getAttribute('data-visible')).toBe('false');
    slotBtn(el, 0).dispatch('focus');
    expect(tip0.getAttribute('data-visible')).toBe('true');
    slotBtn(el, 0).dispatch('blur');
    expect(tip0.getAttribute('data-visible')).toBe('false');
    slotBtn(el, 0).dispatch('mouseenter');
    expect(tip0.getAttribute('data-visible')).toBe('true');
    slotBtn(el, 0).dispatch('mouseleave');
    expect(tip0.getAttribute('data-visible')).toBe('false');

    bar.dispose();
  });

  test('derives cooldown fraction and granting item names from raw SkillLoadoutState without mutating it', () => {
    installDom();
    const bar = createSkillBar({ onActivate: vi.fn() });
    const el = bar.el as unknown as StubElement;

    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, {
      weapon: { id: 10, grantedSkills: ['rebar_sweep'] },
      chest: {
        id: 20,
        grantedSkills: [],
        sockets: {
          lens: { id: 21, grantedSkills: ['cryo_vent'] },
          cue: null,
        },
      },
    });
    // Simulate slot 0 halfway through its cooldown.
    loadout.slots[0].charges = 0;
    loadout.slots[0].cooldownSteps = Math.floor(SKILL_DEFS.rebar_sweep.cooldownSteps / 2);

    const before = structuredClone(loadout);
    bar.update({
      ...loadout,
      energy: 100,
      equipped: {
        weapon: { id: 10, name: 'Titan Pole-Cannon' },
        chest: {
          id: 20,
          name: 'Rig Harness',
          sockets: { lens: { id: 21, name: 'Cryo Aerosol Lens' }, cue: null },
        },
      },
    });
    expect(loadout).toEqual(before);

    const s0 = slotBtn(el, 0);
    expect(el.querySelector('[data-testid=skill-name-0]')?.textContent).toBe('Rebar Sweep');
    expect(s0.getAttribute('data-cooldown-pct')).toBe('0.5');
    expect(s0.classList.contains('hb-dim')).toBe(true);
    expect(slotTooltip(el, 0).textContent).toContain('Titan Pole-Cannon');

    const s1 = slotBtn(el, 1);
    expect(el.querySelector('[data-testid=skill-name-1]')?.textContent).toBe('Cryo-Aerosol Vent');
    expect(s1.classList.contains('hb-dim')).toBe(false);
    expect(slotTooltip(el, 1).textContent).toContain('Cryo Aerosol Lens');

    // Direct SkillLoadoutState without equipped map still renders cleanly with slot fallback label.
    bar.update(loadout);
    expect(slotTooltip(el, 0).textContent).toContain('Equipped Weapon');
    expect(slotTooltip(el, 1).textContent).toContain('Socketed Lens Module');

    bar.dispose();
  });

  test('sanitizes non-finite/out-of-range inputs and becomes a safe no-op after dispose()', () => {
    const { body } = installDom();
    const onActivate = vi.fn();
    const bar = createSkillBar({ onActivate, root: body as unknown as HTMLElement });
    const el = bar.el as unknown as StubElement;

    bar.update({
      energy: Number.NaN,
      slots: [
        {
          skillId: 'sodium_flare',
          charges: -3,
          maxCharges: Number.POSITIVE_INFINITY,
          cooldownPct: 3.5,
        },
        {
          skillId: 'arc_discharge',
          charges: 99,
          maxCharges: 1,
          cooldownPct: -0.4,
        },
      ],
    });

    const s0 = slotBtn(el, 0);
    expect(s0.getAttribute('data-cooldown-pct')).toBe('1');
    expect(s0.classList.contains('hb-dim')).toBe(true);
    expect(slotCharges(el, 0).textContent).toBe('0/2');

    const s1 = slotBtn(el, 1);
    expect(s1.getAttribute('data-cooldown-pct')).toBe('0');
    expect(s1.getAttribute('data-charges')).toBe('1');
    expect(s1.classList.contains('hb-dim')).toBe(false);

    // Null clears back to EMPTY.
    bar.update(null);
    expect(el.querySelector('[data-testid=skill-name-0]')?.textContent).toBe('EMPTY');
    expect(slotBtn(el, 0).getAttribute('aria-disabled')).toBe('true');

    // Dispose detaches element and ignores subsequent updates/clicks.
    expect(body.children).toContain(el);
    bar.dispose();
    expect(body.children).not.toContain(el);

    bar.update({
      slots: [{ skillId: 'arc_discharge', sourceItemName: 'Post Dispose' }],
    });
    slotBtn(el, 0).click();
    expect(onActivate).not.toHaveBeenCalled();
    expect(el.querySelector('[data-testid=skill-name-0]')?.textContent).toBe('EMPTY');
    expect(() => bar.dispose()).not.toThrow();
  });
});
