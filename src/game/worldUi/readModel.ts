import { type Item, type ItemSlot, TIER_COLORS, TIER_NAMES, type Tier } from '../../sim/items';
import { FINALE_PLACE } from '../../sim/level';
import { observeTerminal } from '../../sim/observations';
import { clearedCampaignZones } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { stimSeconds } from '../contracts/stim';
import type { TerminalEquippedEntry, TerminalReadModel } from './types';

const SLOT_ORDER: readonly { readonly slot: ItemSlot; readonly label: string }[] = [
  { slot: 'weapon', label: 'WEAPON' },
  { slot: 'head', label: 'HEAD' },
  { slot: 'chest', label: 'CHEST' },
  { slot: 'gloves', label: 'GLOVES' },
  { slot: 'boots', label: 'BOOTS' },
  { slot: 'lanyard', label: 'BADGE' },
];

const SECTOR_LABELS: readonly string[] = [
  'SECTOR 01 // CORRODED NOIR',
  'SECTOR 02 // FOUNDRY & FERROFLUID',
  'SECTOR 03 // BLOOM GALLERY',
  'SECTOR 04 // BLEACH ARCHIVE',
  'SECTOR 05 // COLLAPSE CORE',
];

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function summarizeItem(item: Item): string {
  const parts: string[] = [];
  if (item.stats?.damage && Number.isFinite(item.stats.damage)) {
    parts.push(`DMG ${Math.round(item.stats.damage)}`);
  }
  if (item.stats?.armor && Number.isFinite(item.stats.armor)) {
    parts.push(`ARM ${Math.round(item.stats.armor)}`);
  }
  if (item.affixes && item.affixes.length > 0) parts.push(`${item.affixes.length} AFFIX`);
  return parts.length > 0 ? parts.join(' · ') : 'STANDARD ISSUE';
}

function toTierHex(tier: Tier): string {
  const raw = TIER_COLORS[tier] ?? 0xe4e7ea;
  return `#${raw.toString(16).padStart(6, '0')}`;
}

function resolveObjectiveSummary(sectorsCleared: number, level: number): string {
  if (level >= 30 && sectorsCleared >= 15) {
    return `REPLAY SECTORS OR ENTER ${FINALE_PLACE}.`;
  }
  if (sectorsCleared === 0) {
    return 'DEPLOY VIA EAST WARP GATE. CLEAR SECTOR 01 CORRODED NOIR.';
  }
  const nextSector = Math.min(5, Math.floor(sectorsCleared / 3) + 1);
  return `ADVANCE CAMPAIGN THROUGH SECTOR 0${nextSector}. MAINTAIN COMPLIANCE.`;
}

/**
 * Pure, deterministic, read-only projection from ECS `Sim` to `TerminalReadModel`.
 * Defensive against partial or invalid simulation inputs; never mutates ECS state.
 */
export function buildTerminalReadModel(sim: Sim | null | undefined): TerminalReadModel {
  const { run, inv, health } = observeTerminal(sim);

  const clearanceLevel = clampInt(run?.level, 1, 30, 1);
  const xp = clampInt(Math.floor(run?.xp ?? 0), 0, 1_000_000, 0);
  const xpNext = clampInt(run?.xpNext, 1, 1_000_000, 100);
  const integrityMax = clampInt(health?.max, 1, 999_999, 100);
  const integrity = clampInt(health?.hp, 0, integrityMax, integrityMax);
  const compliance = clampInt(run?.compliance, 0, 100, 0);
  const entropy = clampInt(run?.friction, 0, 100, 0);
  const kills = clampInt(run?.kills, 0, 999_999, 0);
  const deaths = clampInt(run?.deaths, 0, 999_999, 0);
  // The run counts every clear, repeats too; saves without Zone records have nothing better.
  const zonesCleared = sim?.level ? clearedCampaignZones(sim) : 0;
  const sectorsCleared = zonesCleared || clampInt(run?.sectorsCleared, 0, 15, 0);
  const fellFor = clampInt(run?.fellFor, 0, 999_999, 0);

  const depth = clampInt(run?.depth, 0, 4, 0);
  const currentSectorNumber = Math.min(5, Math.max(1, depth + 1));
  const currentSectorLabel =
    SECTOR_LABELS[currentSectorNumber - 1] ?? SECTOR_LABELS[0] ?? 'SECTOR 01 // CORRODED NOIR';

  const equipped: TerminalEquippedEntry[] = [];
  for (const { slot, label } of SLOT_ORDER) {
    const item = inv?.equipped?.[slot] ?? null;
    if (!item) continue;
    const tier = clampInt(item.tier, 1, 6, 1) as Tier;
    equipped.push(
      Object.freeze({
        slot,
        slotLabel: label,
        name: typeof item.name === 'string' && item.name.trim().length > 0 ? item.name : 'UNLABELED HARDWARE',
        tier,
        tierLabel: (TIER_NAMES[tier] ?? 'COMMON').toUpperCase(),
        tierHex: toTierHex(tier),
        itemLevel: clampInt(item.level, 1, 30, 1),
        summary: summarizeItem(item),
      }),
    );
  }

  return Object.freeze({
    operativeId: 'UNIT K-04',
    outpostLabel: 'OUTPOST-04 // COMPLIANCE AUTHORITY',
    clearanceLevel,
    xp,
    xpNext,
    integrity,
    integrityMax,
    compliance,
    entropy,
    kills,
    deaths,
    sectorsCleared,
    fellFor,
    currentScene: typeof run?.scene === 'string' ? run.scene : 'hub',
    currentSectorNumber,
    currentSectorLabel,
    objectiveSummary: resolveObjectiveSummary(sectorsCleared, clearanceLevel),
    scrip: clampInt(inv?.currencies?.scrip, 0, 9_999_999, 0),
    tape: clampInt(inv?.currencies?.tape, 0, 9_999_999, 0),
    redactions: clampInt(inv?.currencies?.redactions, 0, 9_999_999, 0),
    stims: clampInt(inv?.stims, 0, 99, 0),
    stimCooldown: stimSeconds(inv?.stimCooldown),
    bagCount: Array.isArray(inv?.items) ? inv.items.length : 0,
    equipped: Object.freeze(equipped),
  });
}
