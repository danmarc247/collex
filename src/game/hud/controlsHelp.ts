/** The key list on the pause screen, built from the active bindings. */

import { type ActionName, mergeBindings, standKeys } from '../../engine/input';
import { debugViewAvailable } from './debugAccess';
import { h } from './dom';
import { formatBindingCode } from './settings';
import { STR } from './strings';

export interface ControlsHelpRow {
  readonly keys: string;
  readonly label: string;
  /** The remappable actions this row explains; empty for fixed keys and mouse gestures. */
  readonly actions: readonly ActionName[];
}

type Keybinds = Parameters<typeof mergeBindings>[0];

/** Keys that the HUD takes during play before the action map sees them (`hud/index.ts`). */
export const HUD_KEYS: readonly string[] = ['KeyI', 'KeyC', 'KeyK', 'KeyM', 'KeyN'];

const keyLabel = (code: string) => (code === 'Escape' ? 'Esc' : formatBindingCode(code));

export function controlsHelpRows(keybinds?: Keybinds): ControlsHelpRow[] {
  const bindings = mergeBindings(keybinds);
  const text = STR.controlsHelp;
  const taken = new Set(debugViewAvailable() ? [...HUD_KEYS, 'Tab'] : HUD_KEYS);
  const row = (label: string, actions: ActionName[], fixed: string[] = []): ControlsHelpRow => {
    const keys = actions.flatMap((a) => bindings[a].filter((code) => !taken.has(code)).map(keyLabel));
    return { keys: [...new Set([...keys, ...fixed])].join(' / '), label, actions };
  };
  const single = STR.settings.actionLabels;
  return [
    { keys: text.leftButton, label: text.leftButtonUse, actions: [] },
    {
      keys: standKeys(bindings).includes('KeyR') ? `${text.standAttackKeys} / R+LMB` : text.standAttackKeys,
      label: text.standAttack,
      actions: [],
    },
    row(single.attack, ['attack']),
    row(single.up, ['up']),
    row(single.down, ['down']),
    row(single.left, ['left']),
    row(single.right, ['right']),
    row(single.dodge, ['dodge']),
    row(single.standGround, ['standGround']),
    row(single.interact, ['interact']),
    row(single.stim, ['stim']),
    row(single.skill1, ['skill1']),
    row(single.skill2, ['skill2']),
    row(single.skill3, ['skill3']),
    row(single.skill4, ['skill4']),
    row(text.inventory, ['inventory'], ['I', 'C']),
    { keys: 'K', label: text.skills, actions: [] },
    { keys: 'M', label: text.localMap, actions: [] },
    { keys: 'N', label: text.worldMap, actions: [] },
    row(text.rotate, ['camLeft', 'camRight'], [text.middleDrag]),
    { keys: text.wheel, label: text.zoom, actions: [] },
    row(single.pause, ['pause']),
  ];
}

/** The list element. `update` rebuilds it only when the bindings have changed. */
export function createControlsHelp() {
  const el = h('dl', { class: 'controls-list', 'data-testid': 'controls-help' });
  let shown: string | null = null;
  const update = (keybinds?: Keybinds) => {
    const key = JSON.stringify(keybinds ?? {});
    if (key === shown) return;
    shown = key;
    el.replaceChildren(
      ...controlsHelpRows(keybinds).flatMap((r) => [
        h('dt', {}, h('kbd', { text: r.keys })),
        h('dd', { text: r.label }),
      ]),
    );
  };
  update();
  return { el, update };
}
