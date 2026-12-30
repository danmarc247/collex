/** What the rarity of an item is good for, in one line, and what a swap would break. Pure. */
import {
  affixPair,
  affixText,
  craftSlotsLeft,
  drawbacksOf,
  EFFECT_TEXT,
  flexibleAffixes,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  itemEffects,
  peakRollOf,
  SKILL_CHANGES,
} from '../../../sim/items';
import { isSkillId, SKILL_DEFS } from '../../../sim/systems';

type Equipped = InventoryState['equipped'];

export interface TierRole {
  /** Short label, for example `PAIR`. */
  readonly tag: string;
  readonly text: string;
}

const share = (factor: number): number => Math.round(Math.abs(factor - 1) * 100);

/** `Arc Discharge: 25% shorter cooldown, 10% less damage`, or null without a change. */
export function skillChangeText(item: Item): string | null {
  const own = item.skillChange;
  if (!own || !isSkillId(own.skill)) return null;
  const { cooldown, energy, damage } = SKILL_CHANGES[own.change];
  const parts = [
    cooldown !== 1 && `${share(cooldown)}% ${cooldown < 1 ? 'shorter' : 'longer'} cooldown`,
    energy !== 1 && `${share(energy)}% ${energy < 1 ? 'less' : 'more'} energy`,
    damage !== 1 && `${share(damage)}% ${damage < 1 ? 'less' : 'more'} damage`,
  ].filter(Boolean);
  return `${SKILL_DEFS[own.skill].name}: ${parts.join(', ')}`;
}

function craftBaseText(left: number, affixes: number): string {
  if (left === 0) return 'Both craft slots used.';
  const slots = `${left} craft slot${left === 1 ? '' : 's'}${affixes > 0 ? ' left' : ''}.`;
  return affixes > 0 ? slots : `${slots} Nothing on it, so nothing in the way.`;
}

/** The role line of the item card, or null for lenses, cues and the brick. */
export function tierRole(item: Item): TierRole | null {
  if (!(ITEM_SLOTS as readonly string[]).includes(item.kind)) return null;
  switch (item.tier) {
    case 1:
      return {
        tag: 'CRAFT BASE',
        text: craftBaseText(craftSlotsLeft(item), item.affixes.length),
      };
    case 2: {
      const peak = peakRollOf(item);
      return peak
        ? { tag: 'PEAK ROLL', text: `${affixText(peak)}. No Rare rolls this high.` }
        : { tag: 'DONOR', text: 'Uncommons can roll above any Rare. This one did not.' };
    }
    case 3:
      return { tag: 'FLEXIBLE', text: `${flexibleAffixes(item).length} affixes, none of them fixed.` };
    case 4: {
      const pair = affixPair(item);
      return pair
        ? { tag: 'PAIR', text: `${pair.name}. ${pair.why}` }
        : { tag: 'PAIR', text: 'None. Its affixes do not know each other.' };
    }
    case 5:
      return { tag: 'SKILL CHANGE', text: skillChangeText(item) ?? 'None on file.' };
    case 6:
      return {
        tag: 'DRAWBACK',
        text: drawbacksOf(item).join(', ') || 'None on file. Issued before the policy.',
      };
  }
}

/** What stops working when `next` replaces `now`: rules, pairs and skill changes, by name. */
export function lostInteractions(now: Equipped, next: Equipped): string[] {
  const out: string[] = [];
  const kept = new Set(itemEffects(next));
  for (const id of itemEffects(now)) if (!kept.has(id)) out.push(EFFECT_TEXT[id] ?? id);
  for (const slot of ITEM_SLOTS) {
    const old = now[slot];
    if (!old || next[slot] === old) continue;
    const pair = affixPair(old);
    if (pair && affixPair(next[slot] ?? old)?.name !== pair.name) out.push(`Pair · ${pair.name}`);
    const change = skillChangeText(old);
    const same = next[slot]?.skillChange;
    if (change && (same?.skill !== old.skillChange?.skill || same?.change !== old.skillChange?.change))
      out.push(`Skill change · ${change}`);
  }
  return out;
}

/** Prices the swap adds. A price the worn item already asks is no news. */
export function newDrawbacks(now: Item | null, next: Item): string[] {
  const old = now ? drawbacksOf(now) : [];
  return drawbacksOf(next).filter((text) => !old.includes(text));
}
