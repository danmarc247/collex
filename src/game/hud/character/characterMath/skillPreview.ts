/** Which granted skill goes into which of the four slots. */

import { ITEM_SLOTS } from '../../../../sim/items';
import type { SkillLoadoutState, SkillSlotIndex, SkillSourceSlot } from '../../../../sim/systems/skills';
import {
  buildEmptySkillSlot,
  buildGrantedSlotEntry,
  lookupSourceItemName,
  type SkillCandidate,
  SOURCE_SLOT_NAMES,
} from './skillSlots';
import type {
  EquippedOrSkillMap,
  GrantedSkillBadge,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewTuple,
} from './skillTypes';

/**
 * Resolves the 1-2-3-4 Granted Skill Preview slots deterministically from equipped items,
 * socketed Lens/Cue modules, and optional live `SkillLoadoutState`.
 */
export function resolveGrantedSkillPreview(
  equippedInput: EquippedOrSkillMap,
  options?: {
    readonly skillLoadout?: SkillLoadoutState | null;
    readonly cooldownPct?: number;
    readonly baseHit?: number;
  },
): GrantedSkillPreviewTuple {
  const cdrPct = options?.cooldownPct ?? 0;
  const baseHit = options?.baseHit ?? 0;
  const loadout = options?.skillLoadout ?? null;

  if (loadout?.slots.some((s) => s.skillId !== null)) {
    const out: GrantedSkillPreviewSlot[] = [];
    for (let i = 0; i < 4; i++) {
      const idx = i as SkillSlotIndex;
      const slotState = loadout.slots[idx];
      if (!slotState?.skillId) {
        out.push(buildEmptySkillSlot(idx));
        continue;
      }
      const sourceName = lookupSourceItemName(equippedInput, slotState.sourceItemId, slotState.sourceSlot);
      out.push(
        buildGrantedSlotEntry(
          idx,
          slotState.skillId,
          slotState.sourceItemId,
          sourceName,
          slotState.sourceSlot,
          cdrPct,
          baseHit,
          null,
          {
            charges: slotState.charges,
            maxCharges: slotState.maxCharges,
            cooldownSteps: slotState.cooldownSteps,
          },
        ),
      );
    }
    return [
      out[0] ?? buildEmptySkillSlot(0),
      out[1] ?? buildEmptySkillSlot(1),
      out[2] ?? buildEmptySkillSlot(2),
      out[3] ?? buildEmptySkillSlot(3),
    ];
  }

  const candidates: SkillCandidate[] = [];
  const pushCarrier = (
    carrier:
      | {
          readonly id?: number;
          readonly name?: string;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        }
      | null
      | undefined,
    sourceSlot: SkillSourceSlot,
  ): void => {
    if (!carrier) return;
    const sourceItemId = typeof carrier.id === 'number' ? carrier.id : null;
    const sourceItemName =
      typeof carrier.name === 'string' && carrier.name.trim().length > 0
        ? carrier.name.trim()
        : SOURCE_SLOT_NAMES[sourceSlot];

    if (carrier.grantedSkill && typeof carrier.grantedSkill.id === 'string' && carrier.grantedSkill.id) {
      const preferred =
        carrier.grantedSkill.slot >= 1 && carrier.grantedSkill.slot <= 4
          ? ((carrier.grantedSkill.slot - 1) as SkillSlotIndex)
          : null;
      candidates.push({
        skillId: carrier.grantedSkill.id,
        preferredSlotIndex: preferred,
        sourceItemId,
        sourceItemName,
        sourceSlot,
        badge: carrier.grantedSkill,
      });
    }

    if (Array.isArray(carrier.grantedSkills)) {
      for (const rawId of carrier.grantedSkills) {
        if (typeof rawId === 'string' && rawId.length > 0) {
          candidates.push({
            skillId: rawId,
            preferredSlotIndex: null,
            sourceItemId,
            sourceItemName,
            sourceSlot,
          });
        }
      }
    }
  };

  for (const slot of ITEM_SLOTS) {
    const item = equippedInput[slot];
    if (!item) continue;
    pushCarrier(item, slot);
    if (item.sockets) {
      pushCarrier(item.sockets.lens, 'lens');
      pushCarrier(item.sockets.cue, 'cue');
    }
  }

  const slots: (GrantedSkillPreviewSlot | null)[] = [null, null, null, null];
  const seenSkillIds = new Set<string>();

  // Pass 1: honor explicit 1..4 slot bindings (`grantedSkill.slot`).
  for (const c of candidates) {
    if (c.preferredSlotIndex === null || seenSkillIds.has(c.skillId)) continue;
    if (slots[c.preferredSlotIndex] !== null) continue;
    seenSkillIds.add(c.skillId);
    slots[c.preferredSlotIndex] = buildGrantedSlotEntry(
      c.preferredSlotIndex,
      c.skillId,
      c.sourceItemId,
      c.sourceItemName,
      c.sourceSlot,
      cdrPct,
      baseHit,
      c.badge,
    );
  }

  // Pass 2: assign remaining unique skills to first open slot 0..3.
  for (const c of candidates) {
    if (seenSkillIds.has(c.skillId)) continue;
    const freeIdx = slots.indexOf(null);
    if (freeIdx < 0) break;
    const idx = freeIdx as SkillSlotIndex;
    seenSkillIds.add(c.skillId);
    slots[idx] = buildGrantedSlotEntry(
      idx,
      c.skillId,
      c.sourceItemId,
      c.sourceItemName,
      c.sourceSlot,
      cdrPct,
      baseHit,
      c.badge,
    );
  }

  return [
    slots[0] ?? buildEmptySkillSlot(0),
    slots[1] ?? buildEmptySkillSlot(1),
    slots[2] ?? buildEmptySkillSlot(2),
    slots[3] ?? buildEmptySkillSlot(3),
  ];
}
