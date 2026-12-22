import { h } from '../dom';
export const btn = (label: string, aria: string, fn: () => void, testid: string) => {
  const b = h('button', {
    class: 'mmo-btn mono',
    type: 'button',
    'aria-label': aria,
    'data-testid': testid,
    text: label,
  });
  b.addEventListener('click', fn);
  return b;
};
