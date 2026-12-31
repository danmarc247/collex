/**
 * Pure state normalization and dirty-signature helpers for `SkillLoadoutPanel`.
 *
 * Prevents 60 Hz HUD updates with identical loadout inputs from destroying and recreating
 * interactive skill cards, category tabs, and inspector DOM nodes.
 */
import { ITEM_SLOTS, type Item, WEAPON_CLASS_NAMES } from '../../sim/items';
import {
  type ChassisProfileId,
  DEFAULT_CHASSIS_PROFILE_ID,
  type EquippedItemsMap,
  type LoadoutCatalysts,
  SKILL_DEFS,
  type SkillEligibilityResult,
  type SkillId,
} from '../../sim/systems';
import type { SkillBarSlotSource, SkillBarViewModel } from './skillBarModel';
import { getSkillCategoryProviders, getSkillModifierProviders } from './skillProviderRegistry';
import type { HudState } from './state';

export interface SkillLoadoutPanelState {
  readonly open: boolean;
  readonly slots: readonly (SkillBarSlotSource | null | undefined)[];
  readonly activeSlot?: number;
  readonly energy?: number;
  readonly characterLevel?: number;
  readonly chassisProfileId?: ChassisProfileId;
  readonly equipped?: EquippedItemsMap;
  readonly sovereignCatalysts?: LoadoutCatalysts;
  readonly weaponClassName?: string;
  readonly secondaryLabel?: string;
  readonly dashLabel?: string;
  readonly eligibilityBySkillId?: Readonly<Record<string, SkillEligibilityResult>>;
}

const providerIds = new WeakMap<object, number>();
let nextProviderId = 1;

function providerRefId(provider: object): number {
  let id = providerIds.get(provider);
  if (id === undefined) {
    id = nextProviderId++;
    providerIds.set(provider, id);
  }
  return id;
}

export function isHudState(input: SkillLoadoutPanelState | HudState): input is HudState {
  return 'flow' in input && 'scene' in input && 'currencies' in input;
}

export function normalizePanelState(
  input: SkillLoadoutPanelState | HudState,
  openOverride?: boolean,
): SkillLoadoutPanelState {
  if (!isHudState(input)) {
    return openOverride === undefined ? input : { ...input, open: openOverride };
  }
  const skills: SkillBarViewModel | null | undefined = input.skills;
  const weaponClass = input.character?.weaponClass ?? input.equipped?.weapon?.weaponClass;
  return {
    open: openOverride ?? false,
    slots: skills?.slots ?? [],
    activeSlot: skills?.activeSlot ?? -1,
    energy: input.energy,
    characterLevel: input.character?.level ?? 1,
    chassisProfileId: skills?.chassisProfileId,
    eligibilityBySkillId: skills?.eligibilityBySkillId,
    equipped: input.equipped as unknown as EquippedItemsMap,
    sovereignCatalysts: input.character?.sovereignCatalysts,
    weaponClassName: (weaponClass ? WEAPON_CLASS_NAMES[weaponClass] : 'Primary').toUpperCase(),
    secondaryLabel: 'STAND AND ATTACK',
    dashLabel: 'DODGE',
  };
}

export function resolveSlotDisplayName(skillId: string | null): string {
  if (!skillId) return 'EMPTY';
  if (Object.hasOwn(SKILL_DEFS, skillId)) {
    return SKILL_DEFS[skillId as SkillId].name;
  }
  return skillId;
}

function itemSignature(item: Item | null | undefined): string {
  if (!item) return '-';
  let sig = `${item.id}:${item.tier}:${item.level}:${item.calibration}:${item.weaponClass ?? ''}:${item.name}`;
  if (item.grantedSkills?.length) sig += `;g=${item.grantedSkills.join(',')}`;
  if (item.effects?.length) sig += `;e=${item.effects.join(',')}`;
  if (item.sockets) {
    sig += `;l=${item.sockets.lens ? itemSignature(item.sockets.lens) : '-'}`;
    sig += `;c=${item.sockets.cue ? itemSignature(item.sockets.cue) : '-'}`;
  }
  const stats = item.stats;
  if (stats) {
    const statKeys = Object.keys(stats).sort();
    for (let i = 0; i < statKeys.length; i++) {
      const k = statKeys[i] as keyof typeof stats;
      const v = stats[k];
      if (v !== undefined) sig += `,${k}=${v}`;
    }
  }
  if (item.affixes?.length) {
    for (let i = 0; i < item.affixes.length; i++) {
      const a = item.affixes[i];
      if (a) sig += `;a=${a.id}:${a.stat}:${a.value}:${a.paradox ? 1 : 0}`;
    }
  }
  return sig;
}

function equippedSignature(equipped: EquippedItemsMap | undefined): string {
  if (!equipped) return '';
  let sig = '';
  for (let i = 0; i < ITEM_SLOTS.length; i++) {
    const slot = ITEM_SLOTS[i];
    if (!slot) continue;
    const item = (equipped as Record<string, Item | null | undefined>)[slot];
    sig += `${slot}=${itemSignature(item)}|`;
  }
  return sig;
}

function eligibilitySignature(map: Readonly<Record<string, SkillEligibilityResult>> | undefined): string {
  if (!map) return '';
  const keys = Object.keys(map).sort();
  let sig = '';
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!k) continue;
    const e = map[k];
    if (!e) continue;
    sig += `${k}:${e.eligible ? 1 : 0}:${e.source}:${e.unlockLevel ?? ''}:${e.reason ?? ''}:${e.itemName ?? ''}:${e.sourceLabel ?? ''}|`;
  }
  return sig;
}

function providersSignature(): string {
  const cats = getSkillCategoryProviders();
  const mods = getSkillModifierProviders();
  let sig = 'c:';
  for (let i = 0; i < cats.length; i++) {
    const c = cats[i];
    if (c) sig += `${providerRefId(c)}:${c.id}:${c.order}:${c.label},`;
  }
  sig += '|m:';
  for (let i = 0; i < mods.length; i++) {
    const m = mods[i];
    if (m) sig += `${providerRefId(m)}:${m.id}:${m.order},`;
  }
  return sig;
}

export interface LoadoutDirtyGuard {
  /** Returns true when any panel-relevant input changed since the last render. */
  check(state: SkillLoadoutPanelState): boolean;
  /** Clears cached state so the next open/update forces a fresh render. */
  reset(): void;
}

export function createLoadoutDirtyGuard(): LoadoutDirtyGuard {
  let lastSig: string | null = null;
  let lastEligRef: Readonly<Record<string, SkillEligibilityResult>> | undefined;
  let lastEligSig = '';

  return {
    check(state) {
      const profileId: ChassisProfileId = state.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID;
      const eligMap = state.eligibilityBySkillId;
      if (eligMap !== lastEligRef) {
        lastEligRef = eligMap;
        lastEligSig = eligibilitySignature(eligMap);
      }
      const sig = [
        state.slots[0]?.skillId ?? '',
        state.slots[1]?.skillId ?? '',
        state.slots[2]?.skillId ?? '',
        state.slots[3]?.skillId ?? '',
        state.characterLevel ?? 1,
        profileId,
        state.sovereignCatalysts ?? '',
        state.weaponClassName ?? 'PRIMARY',
        state.secondaryLabel ?? 'STAND AND ATTACK',
        state.dashLabel ?? 'DODGE',
        equippedSignature(state.equipped),
        lastEligSig,
        providersSignature(),
      ].join('\u001f');
      if (sig === lastSig) return false;
      lastSig = sig;
      return true;
    },
    reset() {
      lastSig = null;
      lastEligRef = undefined;
      lastEligSig = '';
    },
  };
}
