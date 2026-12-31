/** Public HUD vocabulary. Each panel owns its English copy under strings/. */
import { CURRENCY_NAMES, type StatKey } from '../../sim/items';
import type { StationKind } from '../../sim/level';
import { actions, inventory, slots } from './strings/inventory';
import {
  dead,
  pause,
  prologue,
  recovery,
  resumeZone,
  returnOutpost,
  saveWarning,
  title,
} from './strings/menus';
import { outpost2, outposts } from './strings/outposts';
import { controlsHelp, hud } from './strings/playing';
import { dubbing, gate, merchant, proptable, supervisor, vending } from './strings/services';
import { lootFilter, settings, slowGame } from './strings/settings';
import {
  greetings,
  outpost2Greetings,
  outpost2StationTitles,
  speakerTags,
  stationGreetingsForDepth,
  stationTitles,
  stationTitlesForDepth,
} from './strings/stations';

export { placeName } from '../../sim/level';

export interface Labels {
  health: string;
  energy: string;
  compliance: string;
  friction: string;
  /** 'shapes' draw geometric minimap dots, 'marks' draw text stage marks. */
  dots: 'shapes' | 'marks';
  /** Prefix of floating damage numbers. */
  floatPrefix: string;
}

export const FINALE_VITALS = { health: 'RETENTION INDEX', energy: 'STIM / ADRENALINE BUFFER' } as const;

export const DECAY_SLIP = 0.35;
export const DECAY_LEAK = 0.8;

const LABELS_LEAK: Labels = Object.freeze({
  health: 'CHASSIS COHERENCE',
  energy: 'NEURAL LOAD',
  compliance: 'SYNC DRIFT',
  friction: 'ENTROPY',
  dots: 'marks',
  floatPrefix: 'Δ ',
});
const LABELS_DEEP: Labels = Object.freeze({
  health: 'COHERENCE',
  energy: 'STAMINA',
  compliance: 'SYNC',
  friction: 'ENTROPY',
  dots: 'shapes',
  floatPrefix: '',
});
const LABELS_BASE: Labels = Object.freeze({
  health: 'INTEGRITY',
  energy: 'STAMINA',
  compliance: 'RATING',
  friction: 'ENTROPY',
  dots: 'shapes',
  floatPrefix: '',
});

/** Labels for a decay value in 0..1 (values outside are clamped). */
export function labelsFor(decayIn: number): Labels {
  const decay = Math.max(0, Math.min(1, Number.isFinite(decayIn) ? decayIn : 0));
  if (decay > DECAY_LEAK) return LABELS_LEAK;
  if (decay >= 0.6) return LABELS_DEEP;
  return LABELS_BASE;
}

/** Telemetry markers that replace minimap dots at high entropy. */
export const STAGE_MARKS = {
  enemy: '[TGT]',
  elite: '[PRIME]',
  drop: '[CACHE]',
  station: '[NODE]',
  exit: '[GATE]',
} as const;

export const STR = {
  recovery,
  resumeZone,
  returnOutpost,
  saveWarning,
  title,
  prologue,
  pause,
  dead,
  slowGame,
  settings,
  lootFilter,
  hud,
  controlsHelp,
  inventory,
  actions,
  slots,
  stationTitles,
  outpost2StationTitles,
  greetings,
  outpost2Greetings,
  speakerTags,
  merchant,
  vending,
  proptable,
  dubbing,
  gate,
  outpost2,
  outposts,
  supervisor,
  costs: CURRENCY_NAMES,
} as const;

export function stationTitle(kind: StationKind, hubDepth = 0): string {
  return stationTitlesForDepth(hubDepth)[kind];
}

export function stationGreeting(kind: StationKind, hubDepth = 0): string {
  return stationGreetingsForDepth(hubDepth)[kind];
}

/**
 * The short station name shown in an interact prompt, taken from the panel title so the prompt and
 * the panel always name the station the same way. `STR.stationTitles` / `STR.outpost2StationTitles`
 * is the single source.
 */
export function stationName(kind: StationKind, hubDepth = 0): string {
  return stationTitle(kind, hubDepth).split(' // ')[0] ?? '';
}

/** Readable names of the stat keys (stat sheet, comparison). */
export const STAT_LABELS: Record<StatKey, string> = {
  damage: 'Damage',
  damagePct: 'Damage %',
  armor: 'Armor',
  retention: 'Integrity',
  caffeine: 'Stamina',
  critPct: 'Crit chance %',
  critDamagePct: 'Crit damage %',
  attackSpeedPct: 'Attack speed %',
  moveSpeedPct: 'Move speed %',
  dodgeDistancePct: 'Dodge distance %',
  cooldownPct: 'Dodge cooldown %',
  stimHealPct: 'Stim healing %',
  leechPct: 'Leech %',
  splatterPct: 'Splatter spread %',
  scripPct: 'Scrip found %',
  detection: 'UI clarity',
  stillCritPct: 'Standing crit %',
  staggerPct: 'Stagger %',
  resistBurnPct: 'Burn resistance %',
  resistPoisonPct: 'Poison resistance %',
  resistShockPct: 'Shock resistance %',
};

/** Format a number for the stat sheet: integers plain, others to one decimal. */
export function fmtNum(v: number): string {
  return Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toString();
}

/** Signed delta text with explicit + or -, so the change is never colour alone. */
export function fmtDelta(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r > 0 ? '+' : r < 0 ? '-' : '±'}${fmtNum(Math.abs(r))}`;
}

/** Clamp ratio to a whole percent 0..100. */
export function pct(value: number, max: number): number {
  if (!(max > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}
