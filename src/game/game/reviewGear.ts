import { addItem, generateItem, type InventoryState } from '../../sim/items';
import { generateTier6ParadoxItem } from '../../sim/items/craftingParadox';
import { createRng } from '../../sim/rng';

const PARADOX = [
  ['weapon', 'overcapped_singularity'],
  ['weapon', 'unbounded_impact'],
  ['boots', 'redacted_velocity'],
  ['chest', 'redacted_plating'],
] as const;
const RESIST = ['resist_burn', 'resist_poison', 'resist_shock'] as const;

/** The bag holds one item per text to read: four paradox affixes and the three resistances. */
export function packItemTexts(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  for (const [kind, guaranteedParadoxId] of PARADOX) {
    const made = generateTier6ParadoxItem(rng, inv, { kind, level, friction: 60, guaranteedParadoxId });
    if (made.ok) addItem(inv, made.item);
  }
  for (const id of RESIST) {
    let item = generateItem(rng, inv, { kind: 'chest', tier: 3, level });
    for (let n = 0; n < 500 && !item.affixes.some((a) => a.id === id); n++)
      item = generateItem(rng, inv, { kind: id === 'resist_shock' ? 'boots' : 'chest', tier: 3, level });
    if (!item.affixes.some((a) => a.id === id)) throw Error(id);
    addItem(inv, item);
  }
}
