/** One item button, used by the locker and by the bag, and where the focus goes after a move. */

import type { StashItem } from '../../../sim/economy/stash';
import { TIER_COLORS, TIER_NAMES } from '../../../sim/items';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from '../dom';
import { cssColor } from '../icons';

interface SlotRefs {
  readonly btn: HTMLButtonElement;
  readonly tierBar: HTMLElement;
  readonly tierTag: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly lockBadge: HTMLElement;
}

/** One item button. `prefix` starts its test ids: `stash-slot-0`, `bag-slot-0`. */
export function createSlot(
  prefix: 'stash' | 'bag' | 'recovery',
  index: number,
  onClick: () => void,
): SlotRefs {
  const tierBar = h('span', {
    class: 'stash-slot-tier-bar',
    'data-testid': `${prefix}-slot-tier-bar-${index}`,
    'aria-hidden': 'true',
  });
  const tierTag = h('span', {
    class: 'stash-slot-tier-tag',
    'data-testid': `${prefix}-slot-tier-${index}`,
    text: '',
  });
  const nameEl = h('span', {
    class: 'stash-slot-name',
    'data-testid': `${prefix}-slot-name-${index}`,
    text: 'EMPTY',
  });
  const lockBadge = h('span', {
    class: 'stash-slot-lock',
    'data-testid': `${prefix}-slot-lock-${index}`,
    hidden: true,
    text: 'LOCKED',
  });
  setHidden(lockBadge, true);
  const btn = h(
    'button',
    {
      type: 'button',
      class: 'stash-slot is-empty',
      'data-slot': String(index),
      'data-testid': `${prefix}-slot-${index}`,
      'aria-label': `Empty slot ${index + 1}`,
      disabled: true,
    },
    tierBar,
    h(
      'div',
      { class: 'stash-slot-top' },
      h('span', { class: 'stash-slot-index', text: String(index + 1).padStart(2, '0') }),
      tierTag,
    ),
    nameEl,
    lockBadge,
  );
  btn.addEventListener('click', onClick);
  return { btn, tierBar, tierTag, nameEl, lockBadge };
}

export function renderSlot(refs: SlotRefs, item: StashItem | null, label: string): void {
  const locked = item?.locked === true;
  toggleClass(refs.btn, 'is-empty', !item);
  toggleClass(refs.btn, 'is-locked', locked);
  setAttr(refs.btn, 'disabled', item ? null : '');
  setAttr(refs.btn, 'data-empty', item ? 'false' : 'true');
  setAttr(refs.btn, 'data-tier', item ? String(item.tier) : null);
  setAttr(refs.btn, 'data-locked', locked ? 'true' : 'false');
  setAttr(refs.btn, 'aria-label', label);
  setStyle(refs.tierBar, 'background', item ? cssColor(TIER_COLORS[item.tier]) : '#262830');
  setText(refs.tierTag, item ? `T${item.tier}` : '');
  setText(refs.nameEl, item ? item.name : 'EMPTY');
  setHidden(refs.lockBadge, !locked);
}

export const describeItem = (item: StashItem): string =>
  `${item.name} (${TIER_NAMES[item.tier]}${item.locked === true ? ', Locked' : ''})`;

/** After a move the used button is gone; hands the focus to the nearest item button left in its list. */
export function refocusSlot(refs: readonly SlotRefs[], focused: number): void {
  if (focused < 0 || refs[focused]?.btn.getAttribute('data-empty') === 'false') return;
  const open = refs
    .map((r, i) => (r.btn.getAttribute('data-empty') === 'false' ? i : -1))
    .filter((i) => i >= 0);
  const next = open.filter((i) => i < focused).pop() ?? open[0];
  if (next !== undefined) refs[next]?.btn.focus({ preventScroll: true });
}

export const focusedSlot = (refs: readonly SlotRefs[]): number =>
  typeof document === 'undefined' ? -1 : refs.findIndex((r) => r.btn === document.activeElement);
