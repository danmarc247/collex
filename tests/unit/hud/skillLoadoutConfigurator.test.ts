import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createSkillLoadoutPanel,
  type SkillLoadoutPanel,
  type SkillLoadoutPanelState,
} from '../../../src/game/hud/skillLoadoutPanel';
import {
  registerSkillCategoryProvider,
  registerSkillModifierProvider,
  resetSkillProviderRegistry,
  resolveSkillCategories,
  resolveSkillModifiers,
} from '../../../src/game/hud/skillProviderRegistry';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import {
  applySave,
  applySkillLoadoutSave,
  parseSave,
  parseSaveWithDefaults,
  toSave,
} from '../../../src/sim/save';
import { CHASSIS_MID_STAGE_LEVEL, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import {
  assignSkillToSlot,
  getSkillLoadout,
  resolveSkillEligibility,
  serializeSkillLoadout,
  swapSkillSlots,
} from '../../../src/sim/systems/skills';
import { Inventory, Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 7): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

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
  setFromString(raw: string): void {
    this.set.clear();
    for (const part of raw.split(/\s+/)) {
      if (part) this.set.add(part);
    }
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class StubElement {
  tagName: string;
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this._text = val;
  }

  get className(): string {
    return this.classList.toString();
  }

  set className(val: string) {
    this.classList.setFromString(val);
  }

  get firstChild(): StubElement | null {
    return this.children[0] ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') this.className = value;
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
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.textContent += node;
      } else {
        node.parentElement = this;
        this.children.push(node);
      }
    }
  }

  removeChild(node: StubElement): StubElement {
    const idx = this.children.indexOf(node);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      node.parentElement = null;
    }
    return node;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.get(type)?.delete(fn);
  }

  dispatch(type: string, event: Record<string, unknown> = {}): void {
    const payload = {
      target: this,
      preventDefault: () => {},
      ...event,
    };
    for (const fn of this.listeners.get(type) ?? []) {
      fn(payload);
    }
  }

  click(opts: Record<string, unknown> = {}): void {
    this.dispatch('click', opts);
  }

  focus(): void {
    const doc = (globalThis as { document?: { activeElement?: unknown } }).document;
    if (doc) doc.activeElement = this;
  }

  closest(selector: string): StubElement | null {
    if (selector === '[hidden]') {
      let cur: StubElement | null = this;
      while (cur) {
        if (cur.hidden) return cur;
        cur = cur.parentElement;
      }
    }
    return null;
  }

  contains(other: unknown): boolean {
    if (other === this) return true;
    for (const child of this.children) {
      if (child.contains(other)) return true;
    }
    return false;
  }

  querySelectorAll(): StubElement[] {
    const out: StubElement[] = [];
    const walk = (el: StubElement): void => {
      for (const c of el.children) {
        if (c.tagName === 'BUTTON') out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }

  findByTestId(testId: string): StubElement | null {
    if (this.getAttribute('data-testid') === testId) return this;
    for (const child of this.children) {
      const hit = child.findByTestId(testId);
      if (hit) return hit;
    }
    return null;
  }
}

function installStubDocument(): { root: StubElement; restore: () => void } {
  const prevDoc = (globalThis as { document?: unknown }).document;
  const root = new StubElement('div');
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => new StubElement(tag),
    activeElement: null,
  };
  return {
    root,
    restore: () => {
      (globalThis as { document?: unknown }).document = prevDoc;
    },
  };
}

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
  resetSkillProviderRegistry();
});

describe('Skill Loadout Configurator — simulation eligibility, slots, and save persistence', () => {
  test('assign unlocked chassis skill and clear slot cleanly', () => {
    const sim = makeTestSim(11);
    // Default Vanguard Breacher at Lv 1 unlocks pneumatic_breach.
    const elig = resolveSkillEligibility(sim, 'pneumatic_breach');
    expect(elig.eligible).toBe(true);
    expect(elig.source).toBe('chassis');
    expect(elig.unlockLevel).toBe(1);

    expect(assignSkillToSlot(sim, 1, 'pneumatic_breach')).toBe(true);
    expect(getSkillLoadout(sim).slots[1].skillId).toBe('pneumatic_breach');

    expect(assignSkillToSlot(sim, 1, null)).toBe(true);
    expect(getSkillLoadout(sim).slots[1].skillId).toBeNull();
  });

  test('auto-swap prevents duplicate assignment across slots 1 to 4', () => {
    const sim = makeTestSim(12);
    // Raise level to 6 so Vanguard Breacher has both pneumatic_breach (Lv 1) and rebar_sweep (Lv 6).
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run trait');
    sim.world.set(Run, { ...r, level: CHASSIS_MID_STAGE_LEVEL });

    expect(assignSkillToSlot(sim, 0, 'pneumatic_breach')).toBe(true);
    expect(assignSkillToSlot(sim, 2, 'rebar_sweep')).toBe(true);

    // Assign pneumatic_breach into slot 2 -> should swap with rebar_sweep in slot 0.
    expect(assignSkillToSlot(sim, 2, 'pneumatic_breach')).toBe(true);

    const slots = serializeSkillLoadout(sim);
    expect(slots[0]).toBe('rebar_sweep');
    expect(slots[2]).toBe('pneumatic_breach');
    const nonNull = slots.filter((s): s is string => s !== null);
    expect(new Set(nonNull).size).toBe(nonNull.length);
  });

  test('direct two-slot swap exchanges skillId, cooldown, and charge states deterministically', () => {
    const sim = makeTestSim(13);
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run trait');
    sim.world.set(Run, { ...r, level: 16 });

    expect(assignSkillToSlot(sim, 0, 'pneumatic_breach')).toBe(true);
    expect(assignSkillToSlot(sim, 3, 'rig_overclock')).toBe(true);

    const loadout = getSkillLoadout(sim);
    loadout.slots[0].cooldownSteps = 75;
    loadout.slots[0].charges = 0;
    loadout.slots[3].cooldownSteps = 15;
    loadout.slots[3].charges = 1;

    expect(swapSkillSlots(sim, 0, 3)).toBe(true);

    expect(loadout.slots[0].skillId).toBe('rig_overclock');
    expect(loadout.slots[0].cooldownSteps).toBe(15);
    expect(loadout.slots[0].charges).toBe(1);
    expect(loadout.slots[3].skillId).toBe('pneumatic_breach');
    expect(loadout.slots[3].cooldownSteps).toBe(75);
    expect(loadout.slots[3].charges).toBe(0);
  });

  test('rejects locked chassis skill with unlock level message without mutating slots', () => {
    const sim = makeTestSim(14);
    // Clear starter equipped weapon so rebar_sweep is evaluated strictly via Vanguard Breacher chassis (Lv 6).
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory trait');
    inv.equipped.weapon = null;
    sim.world.set(Inventory, inv);

    expect(assignSkillToSlot(sim, 0, 'pneumatic_breach')).toBe(true);
    const before = serializeSkillLoadout(sim);

    const elig = resolveSkillEligibility(sim, 'rebar_sweep');
    expect(elig.eligible).toBe(false);
    expect(elig.source).toBe('locked');
    expect(elig.unlockLevel).toBe(CHASSIS_MID_STAGE_LEVEL);
    expect(elig.reason).toContain(`Level ${CHASSIS_MID_STAGE_LEVEL}`);

    expect(assignSkillToSlot(sim, 1, 'rebar_sweep')).toBe(false);
    expect(serializeSkillLoadout(sim)).toEqual(before);
  });

  test('rejects unowned item-granted skill with source message and unlocks when equipped', () => {
    const sim = makeTestSim(15);
    const before = serializeSkillLoadout(sim);
    const locked = resolveSkillEligibility(sim, 'sodium_flare');
    expect(locked.eligible).toBe(false);
    expect(locked.source).toBe('locked');
    expect(locked.reason).toMatch(/equipped gear|socket/i);

    expect(assignSkillToSlot(sim, 0, 'sodium_flare')).toBe(false);
    expect(serializeSkillLoadout(sim)).toEqual(before);

    // Equip an item granting sodium_flare.
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory trait');
    const flareGloves = {
      ...generateItem(sim.rng.loot, inv, { tier: 2, level: 1, kind: 'gloves' }),
      name: 'Sodium Igniter Mitts',
      grantedSkills: ['sodium_flare' as const],
    };
    inv.equipped.gloves = flareGloves;
    sim.world.set(Inventory, inv);

    const unlocked = resolveSkillEligibility(sim, 'sodium_flare');
    expect(unlocked.eligible).toBe(true);
    expect(unlocked.source).toBe('item');
    expect(unlocked.itemName).toBe('Sodium Igniter Mitts');

    expect(assignSkillToSlot(sim, 2, 'sodium_flare')).toBe(true);
    expect(getSkillLoadout(sim).slots[2].skillId).toBe('sodium_flare');
    expect(getSkillLoadout(sim).slots[2].sourceItemId).toBe(flareGloves.id);
  });

  test('save/reload persistence preserves eligible bindings and stays backward-compatible with legacy saves', () => {
    const sim = makeTestSim(16);
    setActiveChassisProfile(sim, 'arc_technician');
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run trait');
    sim.world.set(Run, { ...r, level: 8 });

    expect(assignSkillToSlot(sim, 0, 'arc_discharge')).toBe(true);
    expect(assignSkillToSlot(sim, 3, 'hydraulic_surge')).toBe(true);

    const savedJson = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
    const parsed = parseSave(savedJson);
    expect(parsed).not.toBeNull();
    expect(parsed?.skillLoadout).toEqual(['arc_discharge', null, null, 'hydraulic_surge']);

    // Hydrate into a fresh Sim initialized from the parsed save.
    const reloaded = createSim({ seed: 16, scene: 'hub', save: parsed ?? undefined }) as SimInternal;
    liveSims.push(reloaded);
    const applied = applySave(reloaded, parsed);
    expect(applied.skillLoadout).toEqual(['arc_discharge', null, null, 'hydraulic_surge']);
    expect(serializeSkillLoadout(reloaded)).toEqual(['arc_discharge', null, null, 'hydraulic_surge']);

    // Tampered save containing an ineligible skill clears only the ineligible slot.
    applySkillLoadoutSave(reloaded, ['arc_discharge', 'rail_overwatch', null, 'hydraulic_surge']);
    expect(serializeSkillLoadout(reloaded)).toEqual(['arc_discharge', null, null, 'hydraulic_surge']);

    // Backward compatibility: legacy save omitting skillLoadout parses cleanly and hydrates default.
    const { skillLoadout: _omitted, ...legacyWithoutLoadout } = savedJson;
    const legacyParsed = parseSave(legacyWithoutLoadout);
    expect(legacyParsed).not.toBeNull();
    expect(legacyParsed?.skillLoadout).toBeUndefined();
    const legacyHydrated = parseSaveWithDefaults(legacyWithoutLoadout);
    expect(legacyHydrated?.skillLoadout).toEqual([null, null, null, null]);
  });
});

describe('Skill Loadout Configurator — provider registry, standalone panel, and CSS skin tokens', () => {
  test('custom skill category and modifier providers plug in without modifying core panel code', () => {
    const unregisterCat = registerSkillCategoryProvider({
      id: 'experimental_runes',
      label: 'Experimental Runes',
      order: 30,
      getSkills: () => [
        {
          skillId: 'rune_singularity',
          name: 'Rune Singularity',
          description: 'Collapses local telemetry into a gravitational snare.',
          glyph: '✦',
          categoryId: 'experimental_runes',
          eligible: true,
          source: 'chassis',
          sourceLabel: 'Rune Matrix',
          energyCost: 24,
          cooldownSteps: 180,
          maxCharges: 1,
          range: 5.5,
          aoeRadius: 4.0,
          damageMult: 1.75,
          delivery: 'radial',
          dodgeCancelable: true,
          tags: ['void', 'control'],
          paintTag: 'VOID',
        },
      ],
    });

    const unregisterMod = registerSkillModifierProvider({
      id: 'rune_keystone_provider',
      order: 20,
      getModifiers: (skillId) => [
        {
          id: `rune-overcharge-${skillId}`,
          name: 'Void Resonance Rune',
          source: 'rune',
          active: true,
          summary: '+15% pull radius on VOID paint tiles.',
        },
      ],
    });

    const ctx = {
      characterLevel: 6,
      chassisProfileId: 'vanguard_breacher' as const,
      equipped: {},
      boundSlots: [null, null, null, null],
    };

    const categories = resolveSkillCategories(ctx);
    expect(categories.map((c) => c.id)).toEqual(['chassis', 'item_granted', 'experimental_runes']);
    expect(categories[2]?.skills[0]?.skillId).toBe('rune_singularity');

    const mods = resolveSkillModifiers('rune_singularity', ctx);
    expect(mods.some((m) => m.id === 'rune-overcharge-rune_singularity' && m.source === 'rune')).toBe(true);

    // Mount standalone panel and verify custom category tab & inspector rendering.
    const { root, restore } = installStubDocument();
    const onAssignSkill = vi.fn();
    const onSwapSlots = vi.fn();
    const onClose = vi.fn();
    const onUiSound = vi.fn();
    let panel: SkillLoadoutPanel | null = null;

    try {
      panel = createSkillLoadoutPanel({
        root: root as unknown as HTMLElement,
        onAssignSkill,
        onSwapSlots,
        onClose,
        onUiSound,
      });

      const state: SkillLoadoutPanelState = {
        open: true,
        slots: [{ skillId: 'pneumatic_breach' }, null, null, null],
        // The starter pair unlocks at 3, so the next locked skill is rebar_sweep.
        characterLevel: 3,
        chassisProfileId: 'vanguard_breacher',
        equipped: {},
        weaponClassName: 'SONIC HAMMER',
      };
      panel.update(state);

      const panelRoot = panel.el as unknown as StubElement;
      expect(panelRoot.getAttribute('data-open')).toBe('true');
      expect(panelRoot.findByTestId('skill-loadout-primary')?.textContent).toContain('SONIC HAMMER');
      expect(panelRoot.findByTestId('skill-loadout-dash')?.textContent).toContain('DODGE');
      expect(panelRoot.findByTestId('skill-loadout-slot-0')?.getAttribute('data-skill-id')).toBe(
        'pneumatic_breach',
      );

      // Select locked skill (rebar_sweep at Lv 3) and verify lock banner + deny sound on assign.
      const lockedCard = panelRoot.findByTestId('skill-card-rebar_sweep');
      expect(lockedCard).not.toBeNull();
      lockedCard?.click();

      const lockBanner = panelRoot.findByTestId('skill-inspector-lock-reason');
      expect(lockBanner?.hidden).toBe(false);
      expect(lockBanner?.textContent).toContain('Level 6');

      const assignBtn = panelRoot.findByTestId('skill-inspector-assign');
      expect(assignBtn?.getAttribute('aria-disabled')).toBe('true');
      assignBtn?.click();
      expect(onAssignSkill).not.toHaveBeenCalled();
      expect(onUiSound).toHaveBeenCalledWith('deny');

      // Switch to custom provider tab and assign custom skill to slot 2.
      const customTab = panelRoot.findByTestId('skill-category-tab-experimental_runes');
      expect(customTab).not.toBeNull();
      customTab?.click();

      const customCard = panelRoot.findByTestId('skill-card-rune_singularity');
      expect(customCard).not.toBeNull();
      customCard?.click();

      const modList = panelRoot.findByTestId('skill-inspector-modifiers');
      expect(modList?.textContent).toContain('Void Resonance Rune');

      panelRoot.findByTestId('skill-loadout-slot-1')?.click();
      panelRoot.findByTestId('skill-inspector-assign')?.click();
      expect(onAssignSkill).toHaveBeenCalledWith(1, 'rune_singularity');

      // Clear slot 0.
      panelRoot.findByTestId('skill-loadout-slot-0')?.click();
      panelRoot.findByTestId('skill-loadout-clear-slot')?.click();
      expect(onAssignSkill).toHaveBeenCalledWith(0, null);
    } finally {
      panel?.dispose();
      unregisterCat();
      unregisterMod();
      restore();
    }
  });

  test('skillLoadoutPanel.css takes its colours from the --ui-* roles and respects >= 12px font floor', () => {
    const cssPath = resolve(import.meta.dirname, '../../../src/game/hud/skillLoadoutPanel.css');
    const css =
      readFileSync(cssPath, 'utf8') +
      '\n' +
      readFileSync(cssPath.replace('skillLoadoutPanel.css', 'skillInspector.css'), 'utf8');
    expect(css).toContain('var(--ui-surface-base)');
    expect(css).toContain('var(--ui-accent-primary)');
    expect(css).not.toContain('--skin-');
    expect(css).toContain('prefers-reduced-motion: reduce');

    for (const match of css.matchAll(/font-size\s*:\s*([^;{}]+);/gi)) {
      const val = match[1]?.trim() ?? '';
      for (const pxMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)px\b/g)) {
        expect(Number(pxMatch[1])).toBeGreaterThanOrEqual(12);
      }
    }
  });

  test('60 Hz identical updates do not destroy or recreate tab/card/inspector DOM nodes, and legitimate rebuilds preserve focus', () => {
    const { root, restore } = installStubDocument();
    const onAssignSkill = vi.fn();
    const onSwapSlots = vi.fn();
    const onClose = vi.fn();
    let panel: SkillLoadoutPanel | null = null;

    try {
      panel = createSkillLoadoutPanel({
        root: root as unknown as HTMLElement,
        onAssignSkill,
        onSwapSlots,
        onClose,
      });

      const makeOpenState = (overrides: Partial<SkillLoadoutPanelState> = {}): SkillLoadoutPanelState => ({
        open: true,
        slots: [{ skillId: 'pneumatic_breach' }, null, null, null],
        activeSlot: -1,
        energy: 100,
        characterLevel: 6,
        chassisProfileId: 'vanguard_breacher',
        equipped: {},
        weaponClassName: 'BATON',
        ...overrides,
      });

      panel.update(makeOpenState());
      const panelRoot = panel.el as unknown as StubElement;
      const tabBefore = panelRoot.findByTestId('skill-category-tab-chassis');
      const cardBefore = panelRoot.findByTestId('skill-card-rebar_sweep');
      const metricsBefore = panelRoot.findByTestId('skill-inspector-metrics')?.children[0];
      expect(tabBefore).not.toBeNull();
      expect(cardBefore).not.toBeNull();
      expect(metricsBefore).toBeDefined();

      // Focus the skill card and pump 60 frames with changing unrelated fields (energy) & fresh object literals.
      cardBefore?.focus();
      expect((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement).toBe(
        cardBefore,
      );

      for (let frame = 0; frame < 60; frame++) {
        panel.update(makeOpenState({ energy: 50 + (frame % 50) }));
      }

      // Exact DOM node identity and focus MUST be preserved across identical 60 Hz updates.
      expect(panelRoot.findByTestId('skill-category-tab-chassis')).toBe(tabBefore);
      expect(panelRoot.findByTestId('skill-card-rebar_sweep')).toBe(cardBefore);
      expect(panelRoot.findByTestId('skill-inspector-metrics')?.children[0]).toBe(metricsBefore);
      expect((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement).toBe(
        cardBefore,
      );

      // Legitimate change (slot assignment / level change) DOES rebuild and preserves focus on the focused card.
      panel.update(
        makeOpenState({
          slots: [{ skillId: 'pneumatic_breach' }, { skillId: 'rebar_sweep' }, null, null],
          characterLevel: 7,
        }),
      );
      const cardAfter = panelRoot.findByTestId('skill-card-rebar_sweep');
      expect(cardAfter).not.toBeNull();
      expect(panelRoot.findByTestId('skill-loadout-profile-badge')?.textContent).toContain('LV 7');
      expect((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement).toBe(
        cardAfter,
      );

      // Focus on a category tab is also preserved across legitimate rebuilds.
      const itemTabBefore = panelRoot.findByTestId('skill-category-tab-item_granted');
      itemTabBefore?.focus();
      panel.update(
        makeOpenState({
          slots: [{ skillId: 'pneumatic_breach' }, { skillId: 'rebar_sweep' }, null, null],
          characterLevel: 8,
        }),
      );
      const itemTabAfter = panelRoot.findByTestId('skill-category-tab-item_granted');
      expect((globalThis as { document?: { activeElement?: unknown } }).document?.activeElement).toBe(
        itemTabAfter,
      );
    } finally {
      panel?.dispose();
      restore();
    }
  });
});
