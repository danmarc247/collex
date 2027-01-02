/** The key list on the pause screen, built from the active bindings. */

import { type ActionName, mergeBindings, standKeys } from '../../engine/input';
import { debugViewAvailable, isDebugButtonRevealed } from '../contracts/debugAccess';
import { h } from './dom';
import { keyLabel } from './keyHints';
import { STR } from './strings';

export interface ControlsHelpRow {
  readonly keys: string;
  readonly label: string;
  /** The remappable actions this row explains; empty for fixed keys and mouse gestures. */
  readonly actions: readonly ActionName[];
}

type Keybinds = Parameters<typeof mergeBindings>[0];

export function controlsHelpRows(keybinds?: Keybinds): ControlsHelpRow[] {
  const bindings = mergeBindings(keybinds);
  const text = STR.controlsHelp;
  const debug = isDebugButtonRevealed();
  const taken = new Set(debug ? ['Digit0', 'Digit9', 'F9'] : debugViewAvailable() ? ['Digit0'] : []);
  const row = (label: string, actions: ActionName[], fixed: string[] = []): ControlsHelpRow => {
    const keys = actions.flatMap((a) => bindings[a].filter((code) => !taken.has(code)).map(keyLabel));
    return { keys: [...new Set([...keys, ...fixed])].join(' / '), label, actions };
  };
  /** A panel without a key has no line. */
  const panelRow = (label: string, action: ActionName): ControlsHelpRow[] => {
    const found = row(label, [action]);
    return found.keys ? [found] : [];
  };
  const single = STR.settings.actionLabels;
  return [
    { keys: text.leftButton, label: text.leftButtonUse, actions: [] },
    {
      keys: text.standAttackKeys([...new Set(standKeys(bindings).map(keyLabel))]),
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
    row(text.inventory, ['inventory']),
    ...panelRow(text.skills, 'skills'),
    ...panelRow(text.localMap, 'map'),
    ...panelRow(text.worldMap, 'atlas'),
    ...panelRow('Field Guide', 'guide'),
    row(text.rotate, ['camLeft', 'camRight'], [text.middleDrag]),
    { keys: text.wheel, label: text.zoom, actions: [] },
    { keys: 'T', label: 'Return to hub / Open stash in hub', actions: [] },
    ...(debug
      ? [
          { keys: '0 / F9', label: 'Debug menu', actions: [] },
          { keys: '9', label: 'Toggle autoplay', actions: [] },
        ]
      : []),
    row(single.pause, ['pause']),
    { keys: 'Pad LS / RS', label: 'Move / Aim (gamepad)', actions: [] },
    { keys: 'Pad A / RT · B / LB · X · Y / RB', label: 'Attack · Dodge · Interact · Stim', actions: [] },
    { keys: 'Pad LB/LT + X / Y / B / A', label: 'Skills 1–4 (chord)', actions: [] },
    {
      keys: 'Pad Back / RS / D-pad ↑ ↓ / Start',
      label: 'Inventory / Skills / Map / Overview / Pause',
      actions: [],
    },
    { keys: 'Pad L3 · [ / ]', label: 'Cycle zoom preset · Zoom camera', actions: [] },
    {
      keys: 'Pad D-pad / A / B / LB·RB / RS',
      label: 'Menus: Move / Select / Back / Switch tabs / Scroll',
      actions: [],
    },
  ];
}

/** The list element. `update` rebuilds it only when the bindings have changed. */
export function createControlsHelp() {
  const el = h('dl', { class: 'controls-list', 'data-testid': 'controls-help' });
  let shown: string | null = null;
  let lastKeybindsRef: Keybinds | undefined;
  let initialized = false;
  let debug = false;
  const update = (keybinds?: Keybinds) => {
    if (initialized && keybinds === lastKeybindsRef && debug === isDebugButtonRevealed()) return;
    debug = isDebugButtonRevealed();
    initialized = true;
    lastKeybindsRef = keybinds;
    const key = JSON.stringify([debug, keybinds ?? {}]);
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
