/** Health and energy bars (bottom-left) plus the two thin opposed meters (compliance, friction). */
import { h, setAttr, setStyle, setText } from './dom';
import type { Part } from './part';
import type { HudState } from './state';
import { labelsFor, pct } from './strings';

function bar(testid: string, cls: string) {
  const label = h('span', { class: 'bar-label' });
  const num = h('span', { class: 'bar-num' });
  const fill = h('div', { class: 'bar-fill' });
  const track = h(
    'div',
    { class: 'bar-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 },
    fill,
  );
  const el = h(
    'div',
    { class: `bar ${cls}`, 'data-testid': testid },
    h('div', { class: 'bar-head' }, label, num),
    track,
  );
  return { el, label, num, fill, track };
}

export function createBars(): Part {
  const hp = bar('hud-hp', 'bar-hp');
  const en = bar('hud-energy', 'bar-energy');
  const el = h('div', { class: 'bars' }, hp.el, en.el);
  const patch = (b: ReturnType<typeof bar>, label: string, v: number, max: number) => {
    const p = pct(v, max);
    setText(b.label, label);
    setText(b.num, `${Math.ceil(v)} / ${Math.ceil(max)}`);
    setStyle(b.fill, 'width', `${p}%`);
    setAttr(b.track, 'aria-valuenow', String(p));
    setAttr(b.track, 'aria-label', label);
    setAttr(b.el, 'data-percent', String(p));
  };
  return {
    el,
    update(s: HudState) {
      const l = labelsFor(s.decay);
      patch(hp, l.health, s.hp, s.hpMax);
      patch(en, l.energy, s.energy, s.energyMax);
    },
  };
}

/** Two thin meters grow from the middle in opposite directions: compliance to the left, friction to the right. */
export function createMeters(): Part {
  const cLabel = h('span', { class: 'meter-label' });
  const fLabel = h('span', { class: 'meter-label' });
  const cNum = h('span', { class: 'meter-num' });
  const fNum = h('span', { class: 'meter-num' });
  const cFill = h('div', { class: 'meter-fill meter-compliance' });
  const fFill = h('div', { class: 'meter-fill meter-friction' });
  const el = h(
    'div',
    { class: 'meters', 'data-testid': 'hud-meters' },
    h(
      'div',
      { class: 'meter meter-left' },
      h('div', { class: 'meter-head' }, cLabel, cNum),
      h('div', { class: 'meter-track' }, cFill),
    ),
    h(
      'div',
      { class: 'meter meter-right' },
      h('div', { class: 'meter-head' }, fLabel, fNum),
      h('div', { class: 'meter-track' }, fFill),
    ),
  );
  return {
    el,
    update(s) {
      const l = labelsFor(s.decay);
      setText(cLabel, l.compliance);
      setText(fLabel, l.friction);
      const c = Math.round(Math.max(0, Math.min(100, s.compliance)));
      const f = Math.round(Math.max(0, Math.min(100, s.friction)));
      setText(cNum, String(c));
      setText(fNum, String(f));
      setStyle(cFill, 'width', `${c}%`);
      setStyle(fFill, 'width', `${f}%`);
    },
  };
}
