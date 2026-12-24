/** The small key marks on buttons and tiles, kept equal to the bindings. */

import type { ActionName } from '../../engine/input';
import { setAttr, setText } from './dom';
import type { HudPanel } from './hudKeys';
import { type KeyHints, keyHints, shortKey } from './keyHints';

export interface KeyMark {
  readonly keyEl: HTMLElement;
  readonly target: ActionName | HudPanel;
}

export function createKeyMarks(marks: readonly KeyMark[]) {
  let shown: KeyHints | null = null;
  return (settings?: Parameters<typeof keyHints>[0]): KeyHints => {
    const keys = keyHints(settings);
    if (keys === shown) return keys;
    shown = keys;
    for (const { keyEl, target } of marks) {
      const label = keys.of(target);
      const short = shortKey(label);
      setText(keyEl, short);
      setAttr(keyEl, 'title', short === label.toUpperCase() ? null : label);
    }
    return keys;
  };
}

type Button = Pick<KeyMark, 'keyEl'>;
export function dockKeys(dodge: Button, stim: Button, bag: Button, skills: Button, slots: readonly Button[]) {
  const targets = ['skill1', 'skill2', 'skill3', 'skill4'] as const;
  return createKeyMarks([
    { keyEl: dodge.keyEl, target: 'dodge' },
    { keyEl: stim.keyEl, target: 'stim' },
    { keyEl: bag.keyEl, target: 'inventory' },
    { keyEl: skills.keyEl, target: 'skillLoadout' },
    ...targets.flatMap((target, i) => {
      const button = slots[i];
      return button ? [{ keyEl: button.keyEl, target }] : [];
    }),
  ]);
}
