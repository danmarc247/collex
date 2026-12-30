/** Shows which item is pinned in the comparison box, and which slots of the doll got another piece. */
import './pinnedItem.css';
import { ITEM_SLOTS } from '../../../sim/items';
import { setAttr } from '../dom';
import { spotOf, tint, travel } from '../menuMotion';
import type { HudState } from '../state';
import type { Inspected } from './cellActions';

/** `sheet` holds the bag and the doll; their cells can be built anew at any time. */
export function createPinnedItem(sheet: HTMLElement) {
  let key: string | null = null;
  let cell: HTMLElement | null = null;
  let worn: HudState['equipped'] | null = null;
  const find = (wanted: string | null) =>
    wanted ? sheet.querySelector<HTMLElement>(`[data-key="${wanted}"]`) : null;

  return {
    /** Marks the pinned cell; with another item the mark travels there. */
    show(target: Inspected): void {
      const next = target?.kind === 'bag' ? `bag:${target.id}` : target?.slot ? `slot:${target.slot}` : null;
      if (next === key && cell?.isConnected) return;
      const from = next !== key ? spotOf(cell) : null;
      if (cell) setAttr(cell, 'aria-current', null);
      key = next;
      cell = find(next);
      if (!cell) return;
      setAttr(cell, 'aria-current', 'true');
      travel(from, cell);
    },
    /** Call after the cells were built anew. */
    refresh(): void {
      const again = find(key);
      if (again === cell) return;
      if (cell) setAttr(cell, 'aria-current', null);
      cell = again;
      if (cell) setAttr(cell, 'aria-current', 'true');
    },
    /** Tints a slot once in the colour of its new piece. */
    dress(s: HudState): void {
      const before = worn;
      worn = s.equipped;
      if (!before) return;
      for (const slot of ITEM_SLOTS) {
        const now = s.equipped[slot];
        const el = now && now.id !== before[slot]?.id ? find(`slot:${slot}`) : null;
        if (el) tint(el, 'rarity');
      }
    },
    reset(): void {
      if (cell) setAttr(cell, 'aria-current', null);
      key = cell = worn = null;
    },
  };
}
