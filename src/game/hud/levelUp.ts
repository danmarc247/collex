/**
 * The two HUD parts of a level-up: the line with the new level, and the mark for unlocks the player has
 * not read. The mark sits on the GEAR button and lists every unlock in the character sheet; closing the
 * sheet clears it.
 */

import { levelUp as TEXT } from '../contracts/strings/playing';
import { registerSheetDrawer } from './character/sheetRegistry';
import { clear, h, setAttr, setHidden, setText, toggleClass } from './dom';
import type { Part } from './part';
import type { HudState, UnlockInfo } from './state';
import './levelUp.css';

export function createLevelUpLine(): Part {
  const gains = h('span', { class: 'level-up-gains' });
  const level = h('strong', { class: 'level-up-level' });
  const el = h(
    'div',
    { class: 'level-up', 'data-testid': 'level-up', role: 'status', hidden: true },
    h('span', { class: 'level-up-label', text: TEXT.label }),
    level,
    gains,
  );
  let shown: number | null = null;
  return {
    el,
    update(s) {
      const line = s.levelUp;
      if ((line?.id ?? null) === shown) return;
      shown = line?.id ?? null;
      if (line) {
        setText(level, TEXT.level(line.level));
        setText(gains, TEXT.gains(line.hp, line.damagePct));
      }
      setHidden(el, !line);
    },
  };
}

export interface UnlockMarks {
  update(s: HudState): void;
  /** Call when the character sheet closes. */
  sheetClosed(): void;
  dispose(): void;
}

function row(unlock: UnlockInfo): HTMLElement {
  return h(
    'li',
    { 'data-unlock': unlock.id },
    h('span', { class: 'new-unlock-tag', text: TEXT.tag }),
    h('strong', { text: unlock.name }),
    h('span', { text: unlock.effect }),
  );
}

export function createUnlockMarks(gearButton: HTMLElement): UnlockMarks {
  let all: readonly UnlockInfo[] = [];
  let read = 0;
  const lists = new Set<{ box: HTMLElement; list: HTMLElement }>();

  const render = (): void => {
    const fresh = all.slice(read);
    toggleClass(gearButton, 'has-new-unlocks', fresh.length > 0);
    setAttr(gearButton, 'data-new-unlocks', String(fresh.length));
    for (const { box, list } of lists) {
      setHidden(box, fresh.length === 0);
      clear(list);
      list.append(...fresh.map(row));
    }
  };

  const unregister = registerSheetDrawer({
    id: 'new-unlocks',
    label: TEXT.heading,
    order: 1,
    mount({ root }) {
      const list = h('ul', { class: 'new-unlocks' });
      const box = h('section', { 'aria-label': TEXT.heading }, h('h4', { text: TEXT.heading }), list);
      const entry = { box, list };
      root.append(box);
      lists.add(entry);
      render();
      return { dispose: () => lists.delete(entry) };
    },
  });

  return {
    update(s) {
      const next = s.newUnlocks ?? all;
      if (next === all) return;
      // Another character starts with an empty list.
      if (next.length < all.length) read = 0;
      all = next;
      render();
    },
    sheetClosed() {
      if (read === all.length) return;
      read = all.length;
      render();
    },
    dispose: unregister,
  };
}
