import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  AILMENT_CHIP_LABELS,
  AILMENT_CHIP_ORDER,
  createStatusChips,
  PASSIVE_CHIP_ORDER,
} from '../../../src/game/hud/statusChips';
import {
  AILMENT_IDS,
  type AilmentsSnapshot,
  createAilmentState,
  summarizeAilments,
} from '../../../src/sim/systems/ailments';
import {
  createPassiveSkillsState,
  PASSIVE_DEFS,
  SURVIVAL_PASSIVE_IDS,
} from '../../../src/sim/systems/survivalPassives';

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

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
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

function installDom() {
  const body = new StubElement('body');
  const doc = {
    body,
    createElement: (tag: string) => new StubElement(tag),
  };
  vi.stubGlobal('document', doc);
  return { doc, body };
}

function collectElements(root: StubElement): StubElement[] {
  const list: StubElement[] = [root];
  for (const child of root.children) {
    list.push(...collectElements(child));
  }
  return list;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function makeAilmentsSnapshot(
  patch?: Partial<{ [K in keyof AilmentsSnapshot]: Partial<AilmentsSnapshot[K]> }>,
): AilmentsSnapshot {
  const base = summarizeAilments(createAilmentState());
  return {
    burn: { ...base.burn, ...patch?.burn },
    poison: { ...base.poison, ...patch?.poison },
    shock: { ...base.shock, ...patch?.shock },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Ailment & Survival Passive HUD Chips (src/game/hud/statusChips.ts)', () => {
  test('is strictly read-only, never imports three or koota, and never mutates input snapshots', () => {
    const source =
      readFileSync(resolve(process.cwd(), 'src/game/hud/statusChips.ts'), 'utf8') +
      '\n' +
      readFileSync(resolve(process.cwd(), 'src/game/hud/statusRows.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]three/);
    expect(source).not.toMatch(/from\s+['"]koota/);

    installDom();
    const chips = createStatusChips();

    const ailments = makeAilmentsSnapshot({
      burn: { active: true, stacks: 2, remainingSteps: 180, buildup: 25 },
      shock: { buildup: 60 },
      poison: { immunitySteps: 120 },
    });
    const passives = createPassiveSkillsState({
      emergency_capacitor: true,
      reactive_carapace: true,
      reinforced_bulkhead: true,
    });
    passives.capacitorShield = 40;
    passives.cooldowns.emergency_capacitor = 2400;
    passives.carapaceStacks = 3;
    passives.overShield = 22;

    const ailmentsBefore = structuredClone(ailments);
    const passivesBefore = structuredClone(passives);

    chips.update(ailments, passives);

    expect(ailments).toEqual(ailmentsBefore);
    expect(passives).toEqual(passivesBefore);
    chips.dispose();
  });

  test('manages visibility via options.visible, setVisible(on), and dispose()', () => {
    const { body } = installDom();
    const chips = createStatusChips({ visible: false });
    const root = chips.el as unknown as StubElement;
    body.append(root);

    expect(chips.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);
    expect(root.getAttribute('data-visible')).toBe('false');

    chips.setVisible(true);
    expect(chips.isVisible()).toBe(true);
    expect(root.hidden).toBe(false);
    expect(root.getAttribute('data-visible')).toBe('true');

    // Updating data preserves explicit hidden state.
    chips.setVisible(false);
    chips.update(
      makeAilmentsSnapshot({ burn: { buildup: 50 } }),
      createPassiveSkillsState({ kinetic_siphon: true }),
    );
    expect(chips.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);

    // Default visible=true when options omitted.
    const defaultChips = createStatusChips();
    expect(defaultChips.isVisible()).toBe(true);
    expect((defaultChips.el as unknown as StubElement).hidden).toBe(false);
    defaultChips.dispose();

    // Dispose detaches and renders subsequent calls inert.
    expect(body.children).toContain(root);
    chips.dispose();
    expect(body.children).not.toContain(root);
    expect(chips.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);

    chips.setVisible(true);
    chips.update(makeAilmentsSnapshot({ shock: { active: true, stacks: 3, remainingSteps: 240 } }), null);
    expect(chips.isVisible()).toBe(false);
    expect(root.querySelector('[data-testid=ailment-chip-shock]')?.getAttribute('data-active')).toBe('false');
  });

  test('renders BURN, POISON, SHOCK chips with buildup %, stacks (×1..×3), remaining seconds, IMMUNE badge, and hides inactive zero-buildup ailments', () => {
    installDom();
    expect(AILMENT_CHIP_ORDER).toEqual(AILMENT_IDS);
    expect(AILMENT_CHIP_LABELS).toEqual({ burn: 'BURN', poison: 'POISON', shock: 'SHOCK' });

    const chips = createStatusChips();
    const root = chips.el as unknown as StubElement;
    const ailmentsStrip = root.querySelector('[data-testid=status-ailments]');

    // Initially all inactive and zero buildup -> chips and strip hidden cleanly.
    chips.update(makeAilmentsSnapshot(), null);
    expect(ailmentsStrip?.hidden).toBe(true);
    expect(ailmentsStrip?.getAttribute('data-empty')).toBe('true');
    for (const id of AILMENT_IDS) {
      const chip = root.querySelector(`[data-testid=ailment-chip-${id}]`);
      expect(chip?.hidden).toBe(true);
      expect(chip?.getAttribute('data-visible')).toBe('false');
    }

    // Burn active ×2 with 3.0s left + 40% buildup toward 3rd stack;
    // Poison immune with 2.5s left;
    // Shock inactive with 65% buildup;
    chips.update(
      makeAilmentsSnapshot({
        burn: { active: true, stacks: 2, remainingSteps: 180, buildup: 40, threshold: 100 },
        poison: { active: false, stacks: 0, remainingSteps: 0, buildup: 0, immunitySteps: 150 },
        shock: { active: false, stacks: 0, remainingSteps: 0, buildup: 65, threshold: 100 },
      }),
      null,
    );

    expect(ailmentsStrip?.hidden).toBe(false);
    expect(ailmentsStrip?.getAttribute('data-empty')).toBe('false');

    const burnChip = root.querySelector('[data-testid=ailment-chip-burn]');
    expect(burnChip?.hidden).toBe(false);
    expect(burnChip?.classList.contains('is-active')).toBe(true);
    expect(burnChip?.getAttribute('data-active')).toBe('true');
    expect(burnChip?.getAttribute('data-stacks')).toBe('2');
    expect(burnChip?.getAttribute('data-buildup-pct')).toBe('40');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-code]')?.textContent).toBe('BURN');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-stacks]')?.textContent).toBe('×2');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-stacks]')?.hidden).toBe(false);
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-buildup]')?.textContent).toBe('40%');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-timer]')?.textContent).toBe('3.0s');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-immune]')?.hidden).toBe(true);
    expect(burnChip?.querySelector('.status-chip-glyph')?.textContent).toBe('●');

    const poisonChip = root.querySelector('[data-testid=ailment-chip-poison]');
    expect(poisonChip?.hidden).toBe(true);
    expect(poisonChip?.classList.contains('is-immune')).toBe(true);
    expect(poisonChip?.getAttribute('data-active')).toBe('false');
    expect(poisonChip?.getAttribute('data-immune')).toBe('true');
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-code]')?.textContent).toBe('POISON');
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-immune]')?.hidden).toBe(false);
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-immune]')?.textContent).toBe('IMMUNE');
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-timer]')?.textContent).toBe('2.5s');
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-stacks]')?.hidden).toBe(true);
    expect(poisonChip?.querySelector('.status-chip-glyph')?.textContent).toBe('◇');

    const shockChip = root.querySelector('[data-testid=ailment-chip-shock]');
    expect(shockChip?.hidden).toBe(true);
    expect(shockChip?.classList.contains('is-buildup')).toBe(true);
    expect(shockChip?.getAttribute('data-active')).toBe('false');
    expect(shockChip?.getAttribute('data-buildup-pct')).toBe('65');
    expect(shockChip?.querySelector('[data-testid=ailment-chip-shock-code]')?.textContent).toBe('SHOCK');
    expect(shockChip?.querySelector('[data-testid=ailment-chip-shock-buildup]')?.textContent).toBe('65%');
    expect(
      shockChip?.querySelector('[data-testid=ailment-chip-shock-bar]')?.style.getPropertyValue('width'),
    ).toBe('65%');
    expect(shockChip?.querySelector('[data-testid=ailment-chip-shock-stacks]')?.hidden).toBe(true);
    expect(shockChip?.querySelector('[data-testid=ailment-chip-shock-timer]')?.hidden).toBe(true);
    expect(shockChip?.querySelector('.status-chip-glyph')?.textContent).toBe('◐');

    // Accepts raw AilmentState too and hides cleared ailments cleanly.
    const rawState = createAilmentState();
    rawState.burn.active = true;
    rawState.burn.stacks = 3;
    rawState.burn.remainingSteps = 60;
    chips.update(rawState, null);
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-stacks]')?.textContent).toBe('×3');
    expect(burnChip?.querySelector('[data-testid=ailment-chip-burn-timer]')?.textContent).toBe('1.0s');
    expect(poisonChip?.hidden).toBe(true);
    expect(shockChip?.hidden).toBe(true);

    // Null input hides all ailments.
    chips.update(null, null);
    expect(ailmentsStrip?.hidden).toBe(true);
    expect(burnChip?.hidden).toBe(true);

    chips.dispose();
  });

  test('renders only active survival passives with full names, active highlights, stack/shield (SHD, OVR) readouts, and cooldown countdowns', () => {
    installDom();
    expect(PASSIVE_CHIP_ORDER).toEqual(SURVIVAL_PASSIVE_IDS);

    const chips = createStatusChips();
    const root = chips.el as unknown as StubElement;
    const passivesStrip = root.querySelector('[data-testid=status-passives]');

    // Verify all 8 passive chips exist with exact codes from PASSIVE_DEFS.
    const allPassiveChips = root.querySelectorAll('.status-chip-passive');
    expect(allPassiveChips).toHaveLength(8);
    expect(allPassiveChips.map((c) => c.getAttribute('data-code'))).toEqual([
      'CAP',
      'CAR',
      'SIP',
      'GND',
      'EVD',
      'ADR',
      'STM',
      'BLK',
    ]);

    // When none are unlocked, strip and all chips are hidden.
    const lockedState = createPassiveSkillsState();
    chips.update(null, lockedState);
    expect(passivesStrip?.hidden).toBe(true);
    for (const id of SURVIVAL_PASSIVE_IDS) {
      expect(root.querySelector(`[data-testid=passive-chip-${id}]`)?.hidden).toBe(true);
    }

    // Unlock all 8 passives and populate active states, shields, stacks, and cooldowns.
    const state = createPassiveSkillsState({
      emergency_capacitor: true,
      reactive_carapace: true,
      kinetic_siphon: true,
      thermal_grounding: true,
      evade_phase: true,
      adrenaline_surge: true,
      auto_stim_injector: true,
      reinforced_bulkhead: true,
    });
    state.capacitorShield = 50;
    state.cooldowns.emergency_capacitor = 2700; // 45.0s
    state.carapaceStacks = 4;
    state.overShield = 28.5;
    state.evadePhaseSteps = 90; // 1.5s
    state.evadeDeflectReady = true;
    state.adrenalineActive = true;
    state.cooldowns.auto_stim_injector = 600; // 10.0s

    chips.update(makeAilmentsSnapshot({ burn: { active: true, remainingSteps: 90, buildup: 25 } }), state);

    expect(passivesStrip?.hidden).toBe(false);
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const chip = root.querySelector(`[data-testid=passive-chip-${id}]`);
      expect(chip?.hidden).toBe(id === 'auto_stim_injector');
      expect(chip?.getAttribute('data-unlocked')).toBe('true');
      expect(chip?.querySelector(`[data-testid=passive-chip-${id}-code]`)?.textContent).toBe(
        PASSIVE_DEFS[id].name,
      );
    }

    // CAP: active shield + 45.0s cooldown
    const capChip = root.querySelector('[data-testid=passive-chip-emergency_capacitor]');
    expect(capChip?.classList.contains('is-active')).toBe(true);
    expect(capChip?.classList.contains('is-cooldown')).toBe(true);
    expect(capChip?.querySelector('[data-testid=passive-chip-emergency_capacitor-detail]')?.textContent).toBe(
      'SHD 50',
    );
    expect(
      capChip?.querySelector('[data-testid=passive-chip-emergency_capacitor-cooldown]')?.textContent,
    ).toBe('CD 45.0s');

    // CAR: ×4 stack readout
    const carChip = root.querySelector('[data-testid=passive-chip-reactive_carapace]');
    expect(carChip?.classList.contains('is-active')).toBe(true);
    expect(carChip?.querySelector('[data-testid=passive-chip-reactive_carapace-detail]')?.textContent).toBe(
      '×4',
    );

    // SIP: SHD 50
    const sipChip = root.querySelector('[data-testid=passive-chip-kinetic_siphon]');
    expect(sipChip?.classList.contains('is-active')).toBe(true);
    expect(sipChip?.querySelector('[data-testid=passive-chip-kinetic_siphon-detail]')?.textContent).toBe(
      'SHD 50',
    );

    // GND: active -30% when ailment pressure exists
    const gndChip = root.querySelector('[data-testid=passive-chip-thermal_grounding]');
    expect(gndChip?.classList.contains('is-active')).toBe(true);
    expect(gndChip?.querySelector('[data-testid=passive-chip-thermal_grounding-detail]')?.textContent).toBe(
      '-30%',
    );

    // EVD: DEF 1.5s while deflect charge ready, then 1.0s when deflect consumed
    const evdChip = root.querySelector('[data-testid=passive-chip-evade_phase]');
    expect(evdChip?.classList.contains('is-active')).toBe(true);
    expect(evdChip?.querySelector('[data-testid=passive-chip-evade_phase-detail]')?.textContent).toBe(
      'DEF 1.5s',
    );

    // ADR: +25% speed active highlight
    const adrChip = root.querySelector('[data-testid=passive-chip-adrenaline_surge]');
    expect(adrChip?.classList.contains('is-active')).toBe(true);
    expect(adrChip?.querySelector('[data-testid=passive-chip-adrenaline_surge-detail]')?.textContent).toBe(
      '+25%',
    );

    // STM: CD 10.0s cooldown countdown
    const stmChip = root.querySelector('[data-testid=passive-chip-auto_stim_injector]');
    expect(stmChip?.classList.contains('is-cooldown')).toBe(true);
    expect(
      stmChip?.querySelector('[data-testid=passive-chip-auto_stim_injector-cooldown]')?.textContent,
    ).toBe('CD 10.0s');
    expect(stmChip?.querySelector('.status-chip-glyph')?.textContent).toBe('◷');

    // BLK: OVR 28.5
    const blkChip = root.querySelector('[data-testid=passive-chip-reinforced_bulkhead]');
    expect(blkChip?.classList.contains('is-active')).toBe(true);
    expect(blkChip?.querySelector('[data-testid=passive-chip-reinforced_bulkhead-detail]')?.textContent).toBe(
      'OVR 28.5',
    );

    // Update after EVD deflect consumed & CAP shield expired (still on CD) & ailments cleared.
    state.evadeDeflectReady = false;
    state.evadePhaseSteps = 60;
    state.capacitorShield = 0;
    state.cooldowns.emergency_capacitor = 2580; // 43.0s
    chips.update(makeAilmentsSnapshot(), state);

    expect(evdChip?.querySelector('[data-testid=passive-chip-evade_phase-detail]')?.textContent).toBe('1.0s');
    expect(capChip?.hidden).toBe(true);
    expect(capChip?.classList.contains('is-active')).toBe(false);
    expect(capChip?.classList.contains('is-cooldown')).toBe(true);
    expect(capChip?.querySelector('[data-testid=passive-chip-emergency_capacitor-detail]')?.hidden).toBe(
      true,
    );
    expect(
      capChip?.querySelector('[data-testid=passive-chip-emergency_capacitor-cooldown]')?.textContent,
    ).toBe('CD 43.0s');
    expect(gndChip?.classList.contains('is-active')).toBe(false);
    expect(gndChip?.querySelector('.status-chip-glyph')?.textContent).toBe('○');

    chips.dispose();
  });

  test('enforces >= 12px typography, tabular-nums, sharp border-radius 0, WCAG-AA contrast, and NaN/negative sanitization', () => {
    installDom();
    const chips = createStatusChips();
    const root = chips.el as unknown as StubElement;

    const passives = createPassiveSkillsState({
      emergency_capacitor: true,
      reactive_carapace: true,
      kinetic_siphon: true,
      thermal_grounding: true,
      evade_phase: true,
      adrenaline_surge: true,
      auto_stim_injector: true,
      reinforced_bulkhead: true,
    });
    passives.capacitorShield = Number.NaN;
    passives.overShield = -20;
    passives.carapaceStacks = -3;
    passives.cooldowns.auto_stim_injector = Number.POSITIVE_INFINITY;

    const ailments = makeAilmentsSnapshot({
      burn: { active: false, buildup: Number.NaN, threshold: 100, immunitySteps: -10 },
      poison: { active: true, stacks: 1, remainingSteps: 1, buildup: 250, threshold: 100 },
      shock: { active: false, buildup: -15, threshold: 100 },
    });

    chips.update(ailments, passives);

    // Sanitizes NaN / negative / >100% values safely.
    expect(root.querySelector('[data-testid=ailment-chip-burn]')?.hidden).toBe(true);
    expect(root.querySelector('[data-testid=ailment-chip-shock]')?.hidden).toBe(true);
    const poisonChip = root.querySelector('[data-testid=ailment-chip-poison]');
    expect(poisonChip?.getAttribute('data-buildup-pct')).toBe('100');
    expect(poisonChip?.querySelector('[data-testid=ailment-chip-poison-timer]')?.textContent).toBe('0.1s');
    expect(
      root.querySelector('[data-testid=passive-chip-auto_stim_injector]')?.getAttribute('data-cooldown'),
    ).toBe('false');
    expect(
      root.querySelector('[data-testid=passive-chip-reinforced_bulkhead]')?.classList.contains('is-active'),
    ).toBe(false);

    // Typography floor >= 12px & border-radius 0 & tabular-nums.
    const allEls = collectElements(root);
    const fontSizes = allEls.map((el) => el.style.getPropertyValue('font-size')).filter((v) => v.length > 0);
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const size of fontSizes) {
      expect(size.endsWith('px')).toBe(true);
      expect(Number.parseFloat(size)).toBeGreaterThanOrEqual(12);
    }
    expect(root.style.getPropertyValue('font-variant-numeric')).toBe('tabular-nums');
    expect(root.style.getPropertyValue('border-radius')).toBe('0');

    // WCAG-AA contrast (>= 4.5:1) for active/idle/cooldown foregrounds against chip backgrounds.
    for (const chip of allEls.filter((e) => e.classList.contains('status-chip'))) {
      const bg = chip.style.getPropertyValue('background');
      const fg = chip.querySelector('.status-chip-code')?.style.getPropertyValue('color') ?? '';
      if (bg.startsWith('#') && fg.startsWith('#')) {
        expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }

    chips.dispose();
  });
});
