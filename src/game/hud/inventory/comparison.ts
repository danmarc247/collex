/**
 * What equipping a bag item would change, from the simulation's preview of both builds. Pure: the panel
 * only draws it. Conditional bonuses are in none of the values and are listed with their condition.
 */

import { type Affix, affixText, type Item, type RelicSwap, relicSwap } from '../../../sim/items';
import {
  conditionalAffixes,
  DEFAULT_CHASSIS_PROFILE_ID,
  type EquippedItemsMap,
  type LoadoutPreview,
  resolveSkillEligibilityFromContext,
  SKILL_DEFS,
} from '../../../sim/systems';
import { fmt1, type StatDelta, sheetDeltas, swapped } from '../character/characterMath';
import { type CharacterModel, projectEquipment } from '../character/model';
import type { HudState } from '../state';
import { weaponAilmentText } from '../targetAilments';
import { lostInteractions, newDrawbacks } from './tierRoleText';

export type ValueKey = 'hit' | 'dps' | 'integrity' | 'armor';

export interface ValueChange {
  readonly key: ValueKey;
  readonly label: string;
  readonly before: number;
  readonly after: number;
  readonly delta: number;
  readonly afterText: string;
}

export interface ItemComparison {
  readonly values: readonly ValueChange[];
  readonly stats: readonly StatDelta[];
  readonly conditional: readonly {
    readonly skill?: boolean;
    readonly text: string;
    readonly gained: boolean;
  }[];
  /** What wearing the item costs that the worn one did not. */
  readonly drawbacks: readonly string[];
  /** Rules, pairs and skill changes that end with the swap. */
  readonly lost: readonly string[];
  /** Effects that begin with the swap, and what they cost. */
  readonly relics: RelicSwap;
}

/** `12.5`, or `3.9 ×9` when one attack lands several hits. */
export function hitText(averageHit: number, hitsPerAttack: number): string {
  return hitsPerAttack > 1 ? `${fmt1(averageHit)} ×${hitsPerAttack}` : fmt1(averageHit);
}

export function hitNote(hitsPerAttack: number): string {
  return hitsPerAttack > 1
    ? `Average hit, crits included. One attack has ${hitsPerAttack} hits; DPS counts all of them.`
    : 'Average hit over the combo, crits included.';
}

const VALUES: readonly {
  key: ValueKey;
  label: string;
  read(n: LoadoutPreview): number;
  text(n: LoadoutPreview): string;
}[] = [
  {
    key: 'hit',
    label: 'AVG HIT',
    read: (n) => n.averageHit,
    text: (n) => hitText(n.averageHit, n.hitsPerAttack),
  },
  { key: 'dps', label: 'DPS', read: (n) => n.dps, text: (n) => fmt1(n.dps) },
  { key: 'integrity', label: 'INTEGRITY', read: (n) => n.maxHp, text: (n) => String(Math.round(n.maxHp)) },
  { key: 'armor', label: 'ARMOR', read: (n) => n.armor, text: (n) => String(Math.round(n.armor)) },
];

/** Affixes of `list` without their equals in `other`; two equal ones need two partners. */
function without(list: readonly Affix[], other: readonly Affix[]): Affix[] {
  const rest = other.map((a) => `${a.id}:${a.value}`);
  return list.filter((a) => {
    const at = rest.indexOf(`${a.id}:${a.value}`);
    if (at < 0) return true;
    rest.splice(at, 1);
    return false;
  });
}

/** The comparison for `item`, or null when it goes into no slot (modules, the prop brick). */
export function compareItem(
  s: Pick<HudState, 'equipped' | 'character'>,
  item: Item,
  model?: CharacterModel,
): ItemComparison | null {
  const replacement = swapped(s.equipped, item);
  if (!replacement) return null;
  // Check only grants affected by the swap. Another socket or the chassis may still supply it.
  const grants = new Set<string>();
  for (const piece of [item, s.equipped[item.kind as keyof typeof s.equipped]]) {
    for (const source of [piece, piece?.sockets?.lens, piece?.sockets?.cue])
      for (const id of source?.grantedSkills ?? []) grants.add(id);
  }
  const abilities = [];
  for (const id of grants) {
    const available = (equipped: HudState['equipped']) =>
      resolveSkillEligibilityFromContext(id, {
        equipped: equipped as unknown as EquippedItemsMap,
        characterLevel: s.character?.level ?? 1,
        chassisProfileId: s.character?.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID,
      }).eligible;
    const gained = available(replacement);
    if (gained !== available(s.equipped)) {
      const skill = SKILL_DEFS[id as keyof typeof SKILL_DEFS];
      if (skill) abilities.push({ skill: true, text: `Skill · ${skill.name}`, gained });
    }
  }
  const current = model?.numbers ?? projectEquipment(s.equipped, s.character);
  const preview = model?.preview?.numbers ?? projectEquipment(replacement, s.character);
  const now = conditionalAffixes(s.equipped);
  const then = conditionalAffixes(replacement);
  const ailmentNow = weaponAilmentText(current.weaponClass);
  const ailmentThen = weaponAilmentText(preview.weaponClass);
  const ailmentChange = (text: string, gained: boolean) =>
    ailmentNow !== ailmentThen && text ? [{ text, gained }] : [];
  return {
    values: VALUES.map(({ key, label, read, text }) => {
      const before = read(current);
      const after = read(preview);
      return { key, label, before, after, delta: after - before, afterText: text(preview) };
    }),
    drawbacks: newDrawbacks(s.equipped[item.kind as keyof typeof s.equipped], item),
    lost: lostInteractions(s.equipped, replacement),
    relics: relicSwap(s.equipped, replacement),
    stats: model?.preview?.deltas ?? sheetDeltas(current.stats, preview.stats),
    conditional: [
      ...abilities,
      ...without(then, now).map((a) => ({ text: affixText(a), gained: true })),
      ...ailmentChange(ailmentThen, true),
      ...without(now, then).map((a) => ({ text: affixText(a), gained: false })),
      ...ailmentChange(ailmentNow, false),
    ],
  };
}
