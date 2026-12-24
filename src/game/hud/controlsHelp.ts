/** The key list on the pause screen, built from the active bindings. */

import { type ActionName, mergeBindings, standKeys } from '../../engine/input';
import { debugViewAvailable } from './debugAccess';
import { h } from './dom';
import { HUD_KEYS, type HudPanel, hudPanelOfCode } from './hudKeys';
import { formatBindingCode } from './settings';
import { STR } from './strings';

export interface ControlsHelpRow {
  readonly keys: string;
  readonly label: string;
  /** The remappable actions this row explains; empty for fixed keys and mouse gestures. */
  readonly actions: readonly ActionName[];
}

type Keybinds = Parameters<typeof mergeBindings>[0];

const keyLabel = (code: string) => (code === 'Escape' ? 'Esc' : formatBindingCode(code));

export function controlsHelpRows(keybinds?: Keybinds): ControlsHelpRow[] {
  const bindings = mergeBindings(keybinds);
  const text = STR.controlsHelp;
  const taken = new Set(debugViewAvailable() ? ['Tab'] : []);
  const panelKeys = (panel: HudPanel) =>
    HUD_KEYS.filter((code) => hudPanelOfCode(code, bindings) === panel).map(keyLabel);
  const panelRow = (label: string, panel: HudPanel): ControlsHelpRow[] => {
    const keys = panelKeys(panel).join(' / ');
    return keys ? [{ keys, label, actions: [] }] : [];
  };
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
    row(text.inventory, ['inventory'], panelKeys('inventory')),
    ...panelRow(text.skills, 'skillLoadout'),
    ...panelRow(text.localMap, 'localMap'),
    ...panelRow(text.worldMap, 'worldMap'),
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
