/** One slot of the skill preview: name, cost, cooldown, damage and source item. */

import { ITEM_SLOTS } from '../../../../sim/items';
import { ailmentText } from '../../../../sim/systems/ailmentTexts';
import { skillAilments } from '../../../../sim/systems/playerAilments';
import { getSkillSpec } from '../../../../sim/systems/skillCatalog';
import {
  SKILL_DEFS,
  type SkillId,
  type SkillSlotIndex,
  type SkillSourceSlot,
} from '../../../../sim/systems/skills';
import { fmt1 } from './format';
import { STEPS_PER_SECOND } from './numbers';
import type { EquippedOrSkillMap, GrantedSkillBadge, GrantedSkillPreviewSlot } from './skillTypes';

export const SOURCE_SLOT_NAMES: Readonly<Record<SkillSourceSlot, string>> = {
  weapon: 'Weapon',
  head: 'Headgear',
  chest: 'Rig Frame',
  gloves: 'Gloves',
  boots: 'Boots',
  lanyard: 'Lanyard',
  lens: 'Lens Module',
  cue: 'Cue Core',
};

function formatSkillTitleFromId(skillId: string): string {
  return skillId
    .split('_')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ');
}

export function lookupSourceItemName(
  equipped: EquippedOrSkillMap,
  sourceItemId: number | null,
  sourceSlot: SkillSourceSlot | null,
): string | null {
  if (sourceItemId !== null) {
    for (const slot of ITEM_SLOTS) {
      const item = equipped[slot];
      if (!item) continue;
      if (item.id === sourceItemId && typeof item.name === 'string' && item.name.trim().length > 0) {
        return item.name.trim();
      }
      const lens = item.sockets?.lens;
      if (lens && lens.id === sourceItemId && typeof lens.name === 'string' && lens.name.trim().length > 0) {
        return lens.name.trim();
      }
      const cue = item.sockets?.cue;
      if (cue && cue.id === sourceItemId && typeof cue.name === 'string' && cue.name.trim().length > 0) {
        return cue.name.trim();
      }
    }
  }
  if (sourceSlot) return SOURCE_SLOT_NAMES[sourceSlot];
  return null;
}

export function buildEmptySkillSlot(slotIndex: SkillSlotIndex): GrantedSkillPreviewSlot {
  const slot = (slotIndex + 1) as 1 | 2 | 3 | 4;
  return {
    slot,
    slotIndex,
    empty: true,
    skillId: null,
    name: 'EMPTY',
    description: 'No active skill granted.',
    tag: 'EMPTY',
    sourceItemId: null,
    sourceItemName: null,
    sourceSlot: null,
    energyCost: 0,
    cooldownSteps: 0,
    baseCooldownSteps: 0,
    cooldownSec: 0,
    charges: 0,
    maxCharges: 0,
    damageMult: 0,
    estimatedDamage: 0,
    dodgeCancelable: false,
    channeled: false,
    formula: `Slot ${slot}: Unbound`,
  };
}

export interface SkillCandidate {
  readonly skillId: string;
  readonly preferredSlotIndex: SkillSlotIndex | null;
  readonly sourceItemId: number | null;
  readonly sourceItemName: string | null;
  readonly sourceSlot: SkillSourceSlot | null;
  readonly badge?: GrantedSkillBadge | null;
}

export function buildGrantedSlotEntry(
  slotIndex: SkillSlotIndex,
  skillId: string,
  sourceItemId: number | null,
  sourceItemName: string | null,
  sourceSlot: SkillSourceSlot | null,
  cdrPct: number,
  baseHit: number,
  badge?: GrantedSkillBadge | null,
  liveSlot?: { charges: number; maxCharges: number; cooldownSteps: number },
): GrantedSkillPreviewSlot {
  const slot = (slotIndex + 1) as 1 | 2 | 3 | 4;
  const cdrMult = Math.max(0.2, 1 - cdrPct / 100);

  if (Object.hasOwn(SKILL_DEFS, skillId)) {
    const def = SKILL_DEFS[skillId as SkillId];
    const baseCd = def.cooldownSteps;
    const effCd = Math.max(1, Math.round(baseCd * cdrMult));
    const cdSec = effCd / STEPS_PER_SECOND;
    const estDmg = baseHit * def.damageMult;
    const maxCharges = liveSlot?.maxCharges ?? def.maxCharges;
    const charges = liveSlot?.charges ?? maxCharges;
    return {
      slot,
      slotIndex,
      empty: false,
      skillId,
      name: badge?.name || def.name,
      description: `${badge?.summary || def.description} ${ailmentText(skillAilments(def.id))}`.trim(),
      tag: badge?.tag || def.delivery.toUpperCase(),
      sourceItemId,
      sourceItemName,
      sourceSlot,
      energyCost: def.energyCost,
      cooldownSteps: liveSlot?.cooldownSteps ?? effCd,
      baseCooldownSteps: baseCd,
      cooldownSec: cdSec,
      charges,
      maxCharges,
      damageMult: def.damageMult,
      estimatedDamage: estDmg,
      dodgeCancelable: def.dodgeCancelable,
      channeled: def.channeled,
      formula: `${badge?.name || def.name}: ${def.damageMult.toFixed(2)}× Hit (${fmt1(estDmg)}), ${def.energyCost} Energy, ${cdSec.toFixed(1)}s CD`,
    };
  }

  const spec = getSkillSpec(skillId);
  if (spec) {
    const baseCd = spec.cooldownSteps;
    const effCd = Math.max(1, Math.round(baseCd * cdrMult));
    const cdSec = effCd / STEPS_PER_SECOND;
    const estDmg = baseHit * spec.damageMult;
    const maxCharges = liveSlot?.maxCharges ?? spec.maxCharges;
    const charges = liveSlot?.charges ?? maxCharges;
    return {
      slot,
      slotIndex,
      empty: false,
      skillId,
      name: badge?.name || spec.name,
      description: badge?.summary || spec.description,
      tag: badge?.tag || spec.category.toUpperCase(),
      sourceItemId,
      sourceItemName,
      sourceSlot,
      energyCost: spec.energyCost,
      cooldownSteps: liveSlot?.cooldownSteps ?? effCd,
      baseCooldownSteps: baseCd,
      cooldownSec: cdSec,
      charges,
      maxCharges,
      damageMult: spec.damageMult,
      estimatedDamage: estDmg,
      dodgeCancelable: spec.dodgeCancelable,
      channeled: false,
      formula: `${badge?.name || spec.name}: ${spec.damageMult.toFixed(2)}× Hit (${fmt1(estDmg)}), ${spec.energyCost} Energy, ${cdSec.toFixed(1)}s CD`,
    };
  }

  const fallbackName = badge?.name?.trim() || formatSkillTitleFromId(skillId);
  const fallbackDesc = badge?.summary?.trim() || 'Item-granted active skill.';
  const fallbackTag = badge?.tag?.trim() || 'SKILL';
  return {
    slot,
    slotIndex,
    empty: false,
    skillId,
    name: fallbackName,
    description: fallbackDesc,
    tag: fallbackTag,
    sourceItemId,
    sourceItemName,
    sourceSlot,
    energyCost: 0,
    cooldownSteps: liveSlot?.cooldownSteps ?? 0,
    baseCooldownSteps: 0,
    cooldownSec: (liveSlot?.cooldownSteps ?? 0) / STEPS_PER_SECOND,
    charges: liveSlot?.charges ?? 1,
    maxCharges: liveSlot?.maxCharges ?? 1,
    damageMult: 1,
    estimatedDamage: baseHit,
    dodgeCancelable: true,
    channeled: false,
    formula: `${fallbackName}: ${fallbackDesc}`,
  };
}
