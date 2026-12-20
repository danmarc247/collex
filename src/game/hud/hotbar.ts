/**
 * Tactile ARPG action hotbar along the bottom-center edge: shows primary weapon, hold-attack,
 * dodge readiness, stim count (clickable), and inventory toggle (clickable).
 */
import { WEAPON_CLASS_NAMES } from '../../sim/items/types';
import { DODGE } from '../../sim/tuning';
import { h, setAttr, setText, toggleClass } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';

const TUTORIAL_PULSE_BORDER = '#18e0d0';
const TUTORIAL_PULSE_SHADOW = '0 0 12px rgba(24, 224, 208, 0.75), inset 0 0 8px rgba(24, 224, 208, 0.3)';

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

export interface HotbarOptions {
  readonly onToggleSkillLoadout?: () => void;
}

export function createHotbar(intents: HudIntents, options?: HotbarOptions): Part {
  const lmb = makeSlot('LMB', 'STRIKE');
  const rmb = makeSlot('RMB', 'ATTACK');
  const dodge = makeSlot('SPC', 'DODGE');
  const stim = makeSlot('Q', 'STIM', () => intents.command({ type: 'useStim' }));
  const bag = makeSlot('I', 'GEAR', () => intents.toggleInventory());
  const skills = makeSlot('K', 'SKILLS', () => options?.onToggleSkillLoadout?.());
  skills.el.setAttribute('data-testid', 'hotbar-skills-btn');

  const el = h(
    'div',
    { class: 'hotbar', 'aria-label': 'Action bar' },
    lmb.el,
    rmb.el,
    dodge.el,
    stim.el,
    bag.el,
    skills.el,
  );

  let gearPulsing = false;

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

      const p = s.prologue;
      const shouldPulseGear = Boolean(
        p?.active &&
          !p.prologueCompleted &&
          p.step === 'pickup_and_equip' &&
          p.sampleItemPickedUp &&
          !p.sampleItemEquipped,
      );
      if (shouldPulseGear !== gearPulsing) {
        gearPulsing = shouldPulseGear;
        setAttr(bag.el, 'data-tutorial-pulse', shouldPulseGear ? 'true' : null);
        if (shouldPulseGear) {
          bag.el.style.setProperty('border-color', TUTORIAL_PULSE_BORDER);
          bag.el.style.setProperty('box-shadow', TUTORIAL_PULSE_SHADOW);
        } else {
          bag.el.style.removeProperty('border-color');
          bag.el.style.removeProperty('box-shadow');
        }
      }
    },
  };
}
