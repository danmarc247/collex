/** What is printed on the key that does something now. No text of the game names a rebindable key itself. */

import { type ActionName, actionOfKey, type Bindings, mergeBindings } from '../../engine/input';
import { HUD_KEYS, type HudPanel, hudPanelOfCode } from './hudKeys';
import { formatBindingCode } from './settings';

type KeySettings = {
  readonly bindings?: Parameters<typeof mergeBindings>[0];
  readonly keybinds?: Parameters<typeof mergeBindings>[0];
};

export interface KeyHints {
  /** The first key of an action or a panel; empty when an action has taken the panel's key. */
  of(target: ActionName | HudPanel, preferred?: string): string;
  /** A fixed key, such as an outpost shortcut; empty when it is bound to an action, which then wins. */
  free(code: string): string;
}

export const keyLabel = (code: string): string => (code === 'Escape' ? 'Esc' : formatBindingCode(code));

function hintsFor(bindings: Bindings): KeyHints {
  return {
    of(target, preferred) {
      if (preferred && actionOfKey(bindings, preferred) === target) return keyLabel(preferred);
      const code =
        target in bindings
          ? bindings[target as ActionName][0]
          : HUD_KEYS.find((key) => hudPanelOfCode(key, bindings) === target);
      return code ? keyLabel(code) : '';
    },
    free: (code) => (actionOfKey(bindings, code) ? '' : keyLabel(code)),
  };
}

const DEFAULT_HINTS = hintsFor(mergeBindings());
const known = new WeakMap<object, KeyHints>();

/** The same object until the bindings change, so a part can compare it to skip its work. */
export function keyHints(settings?: KeySettings): KeyHints {
  const source = settings?.bindings ?? settings?.keybinds;
  if (!source) return DEFAULT_HINTS;
  let hints = known.get(source);
  if (!hints) {
    hints = hintsFor(mergeBindings(source));
    known.set(source, hints);
  }
  return hints;
}

/** The four movement keys as one word, such as WASD; longer names are separated. */
export function moveKeys(keys: KeyHints): string {
  const labels = (['up', 'left', 'down', 'right'] as const).map((action) => keys.of(action));
  return labels.join(labels.every((label) => label.length === 1) ? '' : ' / ');
}

/** `text [key]`, or only the text when there is no key. */
export const withKey = (text: string, key: string): string => (key ? `${text} [${key}]` : text);

const SHORT: Readonly<Record<string, string>> = { Space: 'SPC', Shift: 'SHF', Ctrl: 'CTL', Backspace: 'BSP' };

/** At most four characters, for the small key marks of the dock. */
export const shortKey = (label: string): string =>
  SHORT[label] ?? label.replace('Numpad', 'N').slice(0, 4).toUpperCase();
