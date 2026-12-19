/**
 * Tactile ARPG action hotbar along the bottom-center edge: shows primary weapon, hold-attack,
 * dodge readiness, stim count (clickable), and inventory toggle (clickable).
 */
import { WEAPON_CLASS_NAMES } from '../../sim/items/types';
import { DODGE } from '../../sim/tuning';
import { h, setText, toggleClass } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';

function makeSlot(key: string, label: string, onClick?: () => void) {
  const keyEl = h('span', { class: 'hb-key', text: key });
  const nameEl = h('span', { class: 'hb-name', text: label });
  const badgeEl = h('span', { class: 'hb-badge', hidden: true });
  const btn = h(
    'button',
    { type: 'button', class: onClick ? 'hb-slot hb-click' : 'hb-slot', tabindex: -1 },
    keyEl,
    nameEl,
    badgeEl,
  );
  if (onClick) btn.addEventListener('click', onClick);
  return { el: btn, nameEl, badgeEl };
}

export function createHotbar(intents: HudIntents): Part {
  const lmb = makeSlot('LMB', 'STRIKE');
  const rmb = makeSlot('RMB', 'ATTACK');
  const dodge = makeSlot('SPC', 'DODGE');
  const stim = makeSlot('Q', 'STIM', () => intents.command({ type: 'useStim' }));
  const bag = makeSlot('I', 'GEAR', () => intents.toggleInventory());

  const el = h(
    'div',
    { class: 'hotbar', 'aria-label': 'Action bar' },
    lmb.el,
    rmb.el,
    dodge.el,
    stim.el,
    bag.el,
  );

  return {
    el,
    update(s: HudState) {
      const wc = s.equipped.weapon?.weaponClass;
      const wName = (wc ? WEAPON_CLASS_NAMES[wc] : WEAPON_CLASS_NAMES.baton).toUpperCase();
      setText(lmb.nameEl, wName);
      toggleClass(dodge.el, 'hb-dim', s.energy < DODGE.cost);
      toggleClass(stim.el, 'hb-dim', s.stims <= 0);
      stim.badgeEl.hidden = false;
      setText(stim.badgeEl, String(s.stims));
      bag.badgeEl.hidden = s.items.length === 0;
      if (s.items.length > 0) setText(bag.badgeEl, String(s.items.length));
    },
  };
}
