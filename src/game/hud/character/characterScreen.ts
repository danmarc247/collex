/**
 * CHARACTER tab of the inventory panel: key figures, XP ring, posable avatar, stat radar, damage
 * waterfall and six slot cards. Each part is its own module; this file lays them out and routes the
 * model and slot focus. It reads the model only and never sends a command.
 */
import './character.css';
import './characterScreen.css';
import type { ItemSlot } from '../../../sim/items/types';
import { h } from '../dom';
import { createAvatar } from './avatar';
import { fmt1, formatChassisProfileLabel, levelLabel } from './characterMath';
import { createItemCards } from './itemCards';
import type { CharacterModel } from './model';
import { createRadar } from './radar';
import type { Ticker } from './ticker';
import { createWaterfall } from './waterfall';
import { createXpRing } from './xpRing';

export interface CharacterScreen {
  readonly el: HTMLElement;
  update(m: CharacterModel): void;
  focusSlot(slot: ItemSlot | null): void;
}

function panel(cls: string, title: string, code: string, ...children: Node[]): HTMLElement {
  return h(
    'section',
    { class: `cs-panel ${cls}` },
    h(
      'header',
      { class: 'cs-panel-head' },
      h('span', { class: 'cs-h', text: title }),
      h('span', { class: 'cs-code', text: code }),
    ),
    ...children,
  );
}

function figure(label: string, key: string): { el: HTMLElement; value: HTMLElement; unit: HTMLElement } {
  const value = h('span', { class: 'cs-fig-val', 'data-fig': key });
  const unit = h('span', { class: 'cs-fig-unit' });
  return {
    el: h('div', { class: 'cs-fig' }, h('span', { class: 'cs-fig-label', text: label }), value, unit),
    value,
    unit,
  };
}

export function createCharacterScreen(ticker: Ticker): CharacterScreen {
  const xp = createXpRing(ticker);
  const avatar = createAvatar(ticker, { width: 280, height: 250, scale: 1.45 });
  const radar = createRadar(ticker, { size: 260, label: 'Build against base character' });
  const wf = createWaterfall(ticker);
  const cards = createItemCards((slot) => avatar.focus(slot));

  const hit = figure('EXPECTED HIT', 'hit');
  const hp = figure('INTEGRITY', 'hp');
  const mit = figure('MITIGATION', 'mit');
  const crit = figure('CRIT', 'crit');
  const figs = h('div', { class: 'cs-figs' }, hit.el, hp.el, mit.el, crit.el);
  const chassisBadge = h('p', {
    class: 'cs-chassis-badge',
    'data-testid': 'cs-chassis-profile',
    text: `CHASSIS PROFILE: ${formatChassisProfileLabel()}`,
  });
  const nextEl = h('p', { class: 'cs-next', 'data-testid': 'cs-next' });

  const legend = h(
    'p',
    { class: 'cs-legend' },
    h('span', { class: 'cs-key cs-key-base' }),
    'BASE  ',
    h('span', { class: 'cs-key cs-key-build' }),
    'BUILD  ',
    h('span', { class: 'cs-key cs-key-preview' }),
    'SWAP',
  );

  const el = h(
    'div',
    { class: 'cs', 'data-testid': 'character-screen' },
    panel('cs-p-status', 'PROGRESSION', 'XP.01', xp.el, chassisBadge, nextEl, figs),
    panel('cs-p-avatar', 'UNIT K-04', 'FK.02', avatar.el),
    panel('cs-p-radar', 'BUILD PROFILE', 'RAD.03', radar.el, legend),
    panel('cs-p-wf', 'DAMAGE PER HIT', 'DMG.04', wf.el),
    panel('cs-p-cards', 'LOADOUT', 'EQ.05', cards.el),
  );

  return {
    el,
    update(m) {
      xp.update(m.info.level, m.info.xp, m.info.xpNext);
      avatar.update(m.equipped);
      radar.update(m.radar);
      wf.update(m.current, m.preview?.waterfall ?? null, m.combo);
      cards.update(m.equipped);
      const r = m.radar.build;
      hit.value.textContent = fmt1(m.current.expected);
      hit.unit.textContent = `${fmt1(m.current.hit)} before crits`;
      hp.value.textContent = String(Math.round(r[4]));
      hp.unit.textContent = `base ${Math.round(m.radar.base[4])}`;
      mit.value.textContent = `${fmt1(r[3])}`;
      mit.unit.textContent = `% · armor ${Math.round(m.stats.armor ?? 0)}`;
      crit.value.textContent = `${Math.round(m.current.critChance * 100)}`;
      crit.unit.textContent = `% · ×${m.current.critMult.toFixed(2)}`;
      chassisBadge.textContent = `CHASSIS PROFILE: ${formatChassisProfileLabel(m.info.chassisProfileId)}`;
      nextEl.textContent = m.next
        ? `NEXT ${levelLabel(m.info.level + 1)} · +${Math.round(m.next.hp)} INTEGRITY · +${fmt1(m.next.hit)} HIT`
        : 'LEVEL CAP REACHED';
    },
    focusSlot: (slot) => avatar.focus(slot),
  };
}
