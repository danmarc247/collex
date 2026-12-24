import { h, setText } from '../dom';
import { keyHints, withKey } from '../keyHints';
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

export const atlasButton = (open: () => void) =>
  btn('ATLAS', 'Open the World Sector Atlas', open, 'minimap-open-atlas');

export function updateMapButtons(
  close: HTMLElement,
  atlas: HTMLElement,
  settings: Parameters<typeof keyHints>[0],
) {
  const keys = keyHints(settings);
  setText(close, withKey('CLOSE', keys.of('localMap')));
  setText(atlas, withKey('ATLAS', keys.of('worldMap')));
}
