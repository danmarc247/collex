import { h } from './dom';

interface ActionBtnRefs {
  readonly keyEl: HTMLElement;
  readonly el: HTMLButtonElement;
  readonly nameEl: HTMLElement;
  readonly badgeEl: HTMLElement;
}

export function makeCoreBtn(
  key: string,
  label: string,
  extraClass: string,
  onClick?: () => void,
): ActionBtnRefs {
  const keyEl = h('span', { class: 'dock-key', text: key });
  const nameEl = h('span', { class: 'dock-label', text: label });
  const badgeEl = h('span', { class: 'dock-badge', hidden: true });
  const el = h(
    'button',
    {
      type: 'button',
      class: onClick ? `dock-slot dock-click ${extraClass}` : `dock-slot ${extraClass}`,
      tabindex: -1,
    },
    keyEl,
    nameEl,
    badgeEl,
  );
  if (onClick) el.addEventListener('click', onClick);
  return { el, keyEl, nameEl, badgeEl };
}
