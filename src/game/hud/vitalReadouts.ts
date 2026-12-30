/**
 * Status chip accents/formatting and Sector II vital readouts (supplies, heat shield, armor shred chip, heat rail).
 */

import type { WeaponClass } from '../../sim/items';
import {
  type AilmentId,
  ARMOR_SHRED_FACTOR,
  type SkillId,
  type SurvivalPassiveId,
  skillWith,
} from '../../sim/systems';
import { armorLost } from '../contracts/strings/playing';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { type KeyHints, withKey } from './keyHints';
import { grantingItemName, type SkillBarSlotSource } from './skillBarModel';
import type { Sector2HazardHudState } from './state';
import { STR } from './strings';

// --- Status chip accents ---

/** Accent colour of each ailment and passive chip, as a role of the active skin. */
export const AILMENT_ACCENT_COLOR: Readonly<Record<AilmentId, string>> = Object.freeze({
  burn: 'var(--ui-status-burn)',
  poison: 'var(--ui-status-poison)',
  shock: 'var(--ui-status-shock)',
});

export const PASSIVE_ACCENT_COLOR: Readonly<Record<SurvivalPassiveId, string>> = Object.freeze({
  emergency_capacitor: 'var(--ui-accent-primary)',
  reactive_carapace: 'var(--ui-accent-warn)',
  kinetic_siphon: 'var(--ui-status-poison)',
  thermal_grounding: 'var(--ui-status-cold)',
  evade_phase: 'var(--ui-accent-primary)',
  adrenaline_surge: 'var(--ui-accent-warn)',
  auto_stim_injector: 'var(--ui-status-poison)',
  reinforced_bulkhead: 'var(--ui-status-cold)',
});

// --- Status chip number formatting ---

const STEPS_PER_SECOND = 60;

export function safeNonNeg(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Rounded up to the tenth, so that "0.0s" never shows while something still lasts. */
export function formatSeconds(steps: number): string {
  const cleanSteps = safeNonNeg(steps);
  if (cleanSteps <= 0) return '0.0s';
  const tenths = Math.ceil((cleanSteps * 10) / STEPS_PER_SECOND - 1e-9);
  return `${(Math.max(1, tenths) / 10).toFixed(1)}s`;
}

export function formatAmount(value: number): string {
  const clean = Math.round(safeNonNeg(value) * 10) / 10;
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}

// --- Armor shred chip ---

const ARMOR_ACCENT = 'var(--ui-accent-warn)';

/** Chip beside the ailments while an enemy has lowered the hero's armor: how much is lost, and for how long. */
export function createArmorChip() {
  const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '▼' });
  const code = h('span', {
    class: 'status-chip-code',
    text: armorLost(Math.round((1 - ARMOR_SHRED_FACTOR) * 100)),
  });
  const timer = h('span', { class: 'status-chip-timer', text: '' });
  const el = h(
    'div',
    { class: 'status-chip status-chip-armor', role: 'listitem', 'data-testid': 'armor-chip' },
    glyph,
    code,
    timer,
  );
  for (const part of [glyph, code]) setStyle(part, 'color', ARMOR_ACCENT);
  setStyle(el, 'border-color', ARMOR_ACCENT);
  setStyle(el, 'background', 'var(--ui-surface-raised)');
  setHidden(el, true);
  let lastSteps = -1;
  return {
    el,
    /** Returns whether the chip shows. */
    update(steps: number): boolean {
      const shown = steps > 0;
      if (steps === lastSteps) return shown;
      lastSteps = steps;
      setHidden(el, !shown);
      setAttr(el, 'data-remaining-steps', String(steps));
      setText(timer, shown ? formatSeconds(steps) : '');
      return shown;
    },
  };
}

// --- Supply counts ---

type Supplies = Pick<Sector2HazardHudState, 'zoneId' | 'coolantVials' | 'cleatPairs' | 'cleatSteps'>;

export function createSupplyCounts() {
  const el = h('span', { class: 'dock-supplies', 'data-testid': 'dock-supplies', hidden: true });
  let prevRef: Supplies | null | undefined;
  return {
    el,
    update(carried: Supplies | null | undefined): void {
      if (carried === prevRef) return;
      prevRef = carried;
      const words = STR.outpost2;
      const parts: string[] = [];
      if (carried && carried.zoneId !== 'hub_foundry') {
        if (carried.coolantVials > 0) parts.push(words.vials(carried.coolantVials));
        if (carried.cleatPairs > 0 || carried.cleatSteps > 0)
          parts.push(words.cleats(carried.cleatPairs, Math.ceil(carried.cleatSteps / 60)));
      }
      setHidden(el, parts.length === 0);
      setText(el, parts.join(' · '));
    },
  };
}

// --- Heat shield readout ---

type Shield = Pick<
  Sector2HazardHudState,
  'zoneId' | 'heatShieldTier' | 'heatShieldCharge' | 'heatShieldMaxCharge' | 'heatShieldRemainingTicks'
>;

/** Charge and time left of the heat shield, beside the heat meter. Only in a Zone of Sector II. */
export function createShieldReadout() {
  const el = h('span', { class: 'dock-supplies', 'data-testid': 'dock-shield', hidden: true });
  let prevRef: Shield | null | undefined;
  return {
    el,
    update(shield: Shield | null | undefined): void {
      if (shield === prevRef) return;
      prevRef = shield;
      // An empty shield still lowers the heat until its time is up.
      const active = shield && shield.zoneId !== 'hub_foundry' && shield.heatShieldTier > 0 ? shield : null;
      setHidden(el, !active);
      if (!active) return;
      const seconds = Math.ceil(active.heatShieldRemainingTicks / 60);
      const charge = Math.ceil(active.heatShieldCharge);
      setText(el, STR.outpost2.shield(charge, Math.ceil(active.heatShieldMaxCharge), seconds));
    },
  };
}

// --- Heat rail ---

type Heat = Pick<Sector2HazardHudState, 'thermalMeter' | 'overheated' | 'heatWarning'>;

/** Heat meter of the dock in Sector II. Shows the warning before overheating in words, shape and colour. */
export function createHeatRail() {
  const fill = h('div', { class: 'dock-rail-fill dock-rail-thrm' });
  const text = h('span', { class: 'dock-rail-num', text: '0%' });
  const el = h(
    'div',
    { class: 'dock-rail-group dock-rail-group-thrm', 'data-testid': 'dock-heat', hidden: true },
    h('div', { class: 'dock-rail-track' }, fill),
    text,
  );
  let prevRef: Heat | null | undefined;
  let lastPercent = -1;
  return {
    el,
    update(heat: Heat | null | undefined): void {
      if (heat === prevRef) return;
      prevRef = heat;
      const shown = heat && heat.thermalMeter > 0 ? heat : null;
      setHidden(el, !shown);
      toggleClass(el, 'is-warning', Boolean(shown?.heatWarning));
      toggleClass(el, 'is-overheated', Boolean(shown?.overheated));
      if (!shown) return;
      const percent = Math.min(100, Math.round(shown.thermalMeter));
      const words = STR.outpost2.heatRail;
      const word = shown.overheated ? words.overheated : shown.heatWarning ? words.warning : words.calm;
      if (percent !== lastPercent) {
        lastPercent = percent;
        fill.style.setProperty('width', `${percent}%`);
      }
      setText(text, `${percent}% ${word}`);
    },
  };
}

// --- Action dock labels, cooldown quantization & skill display resolution ---

/** One-word dock labels (max 7 characters) so no slot clips or wraps; full names go in the tooltip. */
export const SKILL_DOCK_LABELS: Record<SkillId, string> = {
  arc_discharge: 'ARC',
  pneumatic_breach: 'BREACH',
  thread_run: 'THREAD',
  prism_guard: 'PRISM',
  zero_hour: 'ZERO',
  pale_divide: 'DIVIDE',
  event_horizon: 'WELL',
  phase_stitch: 'PHASE',
  blood_orbit: 'ORBIT',
  rail_overwatch: 'RAIL',
  sodium_flare: 'FLARE',
  hydraulic_surge: 'SURGE',
  rig_overclock: 'CLOCK',
  cryo_vent: 'CRYO',
  telemetry_ping: 'PING',
  void_shutter: 'SHUTTER',
  rebar_sweep: 'SWEEP',
  rail_lock: 'LOCK',
  return_policy: 'RETURN',
  slurry_trench: 'TRENCH',
  capacitor_overdrive: 'DRIVE',
};

export const WEAPON_DOCK_LABELS: Record<WeaponClass, string> = {
  halberd: 'HAMMER',
  baton: 'BATON',
  shotgun: 'SHOTGUN',
  rifle: 'RIFLE',
  proptool: 'LIGHT',
};

/** Quantizes a 0..1 cooldown fraction to 4-degree sweep increments (exact at 0°, 180°, 360°). */
export function quantizeCooldownDeg(pct01: number): number {
  if (pct01 <= 0) return 0;
  if (pct01 >= 1) return 360;
  return Math.round((pct01 * 360) / 4) * 4;
}

const EMPTY_SKILL_INFO = {
  skillId: null as SkillId | null,
  name: '+',
  code: '+',
  title: 'Empty skill slot — click to configure',
  energyCost: 0,
  cooldownSteps: 0,
  cooldownPct: 0,
  charges: 0,
  maxCharges: 0,
};
const skillInfoScratch = { ...EMPTY_SKILL_INFO };

export function resolveSkillDisplay(
  raw: SkillBarSlotSource | null | undefined,
  equipped?: Parameters<typeof grantingItemName>[1],
) {
  if (!raw?.skillId) return Object.assign(skillInfoScratch, EMPTY_SKILL_INFO);
  const def = skillWith(equipped ?? {}, raw.skillId);
  const code = ('code' in raw && raw.code ? raw.code : undefined) ?? raw.skillId.slice(0, 4).toUpperCase();
  const name = ('name' in raw && raw.name ? raw.name : undefined) ?? def?.name ?? raw.skillId;
  const energyCost =
    ('energyCost' in raw && typeof raw.energyCost === 'number' && Number.isFinite(raw.energyCost)
      ? Math.max(0, raw.energyCost)
      : undefined) ??
    def?.energyCost ??
    0;
  const cooldownSteps =
    typeof raw.cooldownSteps === 'number' && Number.isFinite(raw.cooldownSteps)
      ? Math.max(0, raw.cooldownSteps)
      : 0;
  const maxCd = def?.cooldownSteps ?? 60;
  const cooldownPct =
    'cooldownPct' in raw && typeof raw.cooldownPct === 'number' && Number.isFinite(raw.cooldownPct)
      ? Math.max(0, Math.min(1, raw.cooldownPct))
      : cooldownSteps > 0 && maxCd > 0
        ? Math.max(0, Math.min(1, cooldownSteps / maxCd))
        : 0;
  const maxCharges =
    typeof raw.maxCharges === 'number' && Number.isFinite(raw.maxCharges)
      ? Math.max(0, Math.floor(raw.maxCharges))
      : (def?.maxCharges ?? 0);
  const charges =
    typeof raw.charges === 'number' && Number.isFinite(raw.charges)
      ? Math.min(maxCharges, Math.max(0, Math.floor(raw.charges)))
      : maxCharges;
  skillInfoScratch.skillId = raw.skillId;
  skillInfoScratch.name = name;
  skillInfoScratch.code = code.toUpperCase();
  skillInfoScratch.title = `${name}${energyCost > 0 ? ` (${energyCost} EN)` : ''}`;
  skillInfoScratch.energyCost = energyCost;
  skillInfoScratch.cooldownSteps = cooldownSteps;
  skillInfoScratch.cooldownPct = cooldownPct;
  skillInfoScratch.charges = charges;
  skillInfoScratch.maxCharges = maxCharges;
  return skillInfoScratch;
}

export interface DockSkillBtn {
  readonly index: 0 | 1 | 2 | 3;
  readonly el: HTMLButtonElement;
  readonly keyEl: HTMLElement;
  readonly costEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly sweepEl: HTMLElement;
  readonly cdEl: HTMLElement;
  readonly chargesEl: HTMLElement;
  readonly tooltip: HTMLElement;
  hasSkill: boolean;
  lastId: SkillId | null | undefined;
  lastSourceId: number | null | undefined;
  lastTitle: string;
  lastCost: number;
  lastEquip: unknown;
  lastKeys: unknown;
  lastDeg: number;
  lastCdTenths: number;
  lastCharges: number;
  lastMaxCharges: number;
  lastInsuff: boolean | null;
  lastOnCd: boolean | null;
}

/** Updates one action-dock skill slot, caching identity/tooltip/quantized cooldown state in JS. */
export function patchDockSkillSlot(
  btn: DockSkillBtn,
  rawSlot: SkillBarSlotSource | null | undefined,
  equipped: Parameters<typeof grantingItemName>[1],
  energyNow: number,
  keys: KeyHints,
): void {
  const info = resolveSkillDisplay(rawSlot, equipped);
  const isEmpty = info.skillId === null;
  const srcId = rawSlot && 'sourceItemId' in rawSlot ? (rawSlot.sourceItemId ?? null) : null;
  btn.hasSkill = !isEmpty;
  if (
    btn.lastId !== info.skillId ||
    btn.lastSourceId !== srcId ||
    btn.lastTitle !== info.title ||
    btn.lastCost !== info.energyCost ||
    btn.lastEquip !== equipped ||
    btn.lastKeys !== keys
  ) {
    btn.lastId = info.skillId;
    btn.lastSourceId = srcId;
    btn.lastTitle = info.title;
    btn.lastCost = info.energyCost;
    btn.lastEquip = equipped;
    btn.lastKeys = keys;
    setAttr(btn.el, 'data-empty', isEmpty ? 'true' : 'false');
    setAttr(btn.el, 'data-skill-id', info.skillId);
    const source = grantingItemName(rawSlot, equipped);
    const description = source ? `${info.title} · Granted by ${source}` : info.title;
    setText(btn.tooltip, isEmpty ? withKey(description, keys.of('skillLoadout')) : description);
    setText(btn.nameEl, info.skillId ? (SKILL_DOCK_LABELS[info.skillId] ?? info.code) : '+');
    setHidden(btn.costEl, isEmpty || info.energyCost <= 0);
    if (!isEmpty && info.energyCost > 0) setText(btn.costEl, `${info.energyCost}E`);
    setAttr(btn.el, 'aria-label', isEmpty ? `Skill slot ${btn.index + 1}` : null);
    setAttr(btn.el, 'aria-description', isEmpty ? null : `Skill slot ${btn.index + 1}: ${description}`);
  }

  const insufficient = !isEmpty && info.energyCost > energyNow;
  if (btn.lastInsuff !== insufficient) {
    btn.lastInsuff = insufficient;
    btn.el.setAttribute('data-insufficient-energy', insufficient ? 'true' : 'false');
    toggleClass(btn.el, 'dock-insufficient', insufficient);
  }

  const onCd = !isEmpty && info.cooldownSteps > 0;
  if (btn.lastOnCd !== onCd) {
    btn.lastOnCd = onCd;
    btn.el.setAttribute('data-on-cooldown', onCd ? 'true' : 'false');
    toggleClass(btn.el, 'dock-cooldown', onCd);
    setHidden(btn.cdEl, !onCd);
    if (!onCd) btn.lastCdTenths = -1;
  }
  const deg = quantizeCooldownDeg(info.cooldownPct);
  if (btn.lastDeg !== deg) {
    btn.lastDeg = deg;
    btn.sweepEl.style.setProperty('--cd-deg', `${deg}deg`);
  }
  if (onCd) {
    const tenths = Math.round((info.cooldownSteps * 10) / 60);
    if (btn.lastCdTenths !== tenths) {
      btn.lastCdTenths = tenths;
      btn.cdEl.textContent = `${(tenths * 0.1).toFixed(1)}s`;
    }
  }

  if (btn.lastCharges !== info.charges || btn.lastMaxCharges !== info.maxCharges) {
    btn.lastCharges = info.charges;
    btn.lastMaxCharges = info.maxCharges;
    const showCharges = !isEmpty && info.maxCharges > 1;
    setHidden(btn.chargesEl, !showCharges);
    if (showCharges) btn.chargesEl.textContent = String(info.charges);
  }
}
