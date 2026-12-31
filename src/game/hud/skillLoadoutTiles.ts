/** The skill bar mirror of the loadout panel: the three tiles that cannot be changed there, and all key marks. */

import { h, setAttr } from './dom';
import { createKeyMarks, type KeyMark } from './keyMarks';

function fixedTile(id: string, aria: string, key: string, name: string) {
  const keyEl = h('kbd', { class: 'slc-keycap', text: key });
  const nameEl = h('span', { class: 'slc-slot-name', text: name });
  const el = h(
    'div',
    { class: 'slc-slot-tile is-readonly', 'data-testid': `skill-loadout-${id}`, 'aria-label': aria },
    h('div', { class: 'slc-slot-top' }, keyEl),
    nameEl,
  );
  return { el, keyEl, nameEl };
}

/** Both attacks are mouse gestures and have no other key; the dodge key can be changed. */
export function createFixedTiles() {
  const primary = fixedTile('primary', 'Primary Attack (LMB)', 'LMB', 'PRIMARY');
  const secondary = fixedTile('secondary', 'Stand and attack (RMB)', 'RMB', 'STAND AND ATTACK');
  const dash = fixedTile('dash', 'Dash / Dodge', '', 'DODGE');
  return {
    tiles: [primary.el, secondary.el, dash.el],
    primaryNameEl: primary.nameEl,
    secondaryNameEl: secondary.nameEl,
    dashNameEl: dash.nameEl,
    dash,
  };
}

const SKILL_ACTIONS = ['skill1', 'skill2', 'skill3', 'skill4'] as const;

export function loadoutKeys(
  { dash }: Pick<ReturnType<typeof createFixedTiles>, 'dash'>,
  slots: readonly Pick<KeyMark, 'keyEl'>[],
) {
  const update = createKeyMarks([
    { keyEl: dash.keyEl, target: 'dodge' },
    ...SKILL_ACTIONS.flatMap((target, i) => {
      const slot = slots[i];
      return slot ? [{ keyEl: slot.keyEl, target }] : [];
    }),
  ]);
  return (settings?: Parameters<typeof update>[0]): void => {
    setAttr(dash.el, 'aria-label', `Dash / Dodge (${update(settings).of('dodge')})`);
  };
}
