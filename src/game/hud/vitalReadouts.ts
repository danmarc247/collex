/**
 * Status chip accents/formatting and Sector II vital readouts (supplies, heat shield, armor shred chip, heat rail).
 */

import { type AilmentId, ARMOR_SHRED_FACTOR, type SurvivalPassiveId } from '../../sim/systems';
import { armorLost } from '../contracts/strings/playing';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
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
  return {
    el,
    /** Returns whether the chip shows. */
    update(steps: number): boolean {
      const shown = steps > 0;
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
  const el = h('span', { class: 'ad-supplies', 'data-testid': 'dock-supplies', hidden: true });
  return {
    el,
    update(carried: Supplies | null | undefined): void {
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
  const el = h('span', { class: 'ad-supplies', 'data-testid': 'dock-shield', hidden: true });
  return {
    el,
    update(shield: Shield | null | undefined): void {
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
  const fill = h('div', { class: 'ad-rail-fill ad-rail-thrm' });
  const text = h('span', { class: 'ad-rail-num', text: '0%' });
  const el = h(
    'div',
    { class: 'ad-rail-group ad-rail-group-thrm', 'data-testid': 'dock-heat', hidden: true },
    h('div', { class: 'ad-rail-track' }, fill),
    text,
  );
  return {
    el,
    update(heat: Heat | null | undefined): void {
      const shown = heat && heat.thermalMeter > 0 ? heat : null;
      setHidden(el, !shown);
      toggleClass(el, 'is-warning', Boolean(shown?.heatWarning));
      toggleClass(el, 'is-overheated', Boolean(shown?.overheated));
      if (!shown) return;
      const percent = Math.min(100, Math.round(shown.thermalMeter));
      const words = STR.outpost2.heatRail;
      const word = shown.overheated ? words.overheated : shown.heatWarning ? words.warning : words.calm;
      setStyle(fill, 'width', `${percent}%`);
      setText(text, `${percent}% ${word}`);
    },
  };
}
