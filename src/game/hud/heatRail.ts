/** Heat meter of the dock in Sector II. Shows the warning before overheating in words, shape and colour. */
import { h, setHidden, setStyle, setText, toggleClass } from './dom';
import type { Sector2HazardHudState } from './state';
import { STR } from './strings';

type Heat = Pick<Sector2HazardHudState, 'thermalMeter' | 'overheated' | 'heatWarning'>;

export function createHeatRail() {
  const fill = h('div', { class: 'ad-rail-fill ad-rail-thrm' });
  const text = h('span', { class: 'ad-rail-num', text: '0%' });
  const el = h(
    'div',
    { class: 'ad-rail-group ad-rail-group-thrm', 'data-testid': 'dock-heat', hidden: true },
    h('div', { class: 'ad-rail-track' }, fill),
    text,
  );
  return {
    el,
    update(heat: Heat | null | undefined): void {
      const shown = heat && heat.thermalMeter > 0 ? heat : null;
      setHidden(el, !shown);
      toggleClass(el, 'is-warning', Boolean(shown?.heatWarning));
      toggleClass(el, 'is-overheated', Boolean(shown?.overheated));
      if (!shown) return;
      const percent = Math.min(100, Math.round(shown.thermalMeter));
      const words = STR.outpost2.heatRail;
      const word = shown.overheated ? words.overheated : shown.heatWarning ? words.warning : words.calm;
      setStyle(fill, 'width', `${percent}%`);
      setText(text, `${percent}% ${word}`);
    },
  };
}
