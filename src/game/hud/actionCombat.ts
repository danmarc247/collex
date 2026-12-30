import type { ActionStamp } from '../contracts/hudState';
import { actionCombat as labels } from '../contracts/strings/playing';
import { h, setAttr, setHidden, setText, svg } from './dom';
import type { Part } from './part';
import type { HudState } from './state';
import { createStreakNumber, LARGEST } from './streakNumber';
import { EDGE, ROWS } from './streakRows';
import { createStreakTear } from './streakTear';
import './actionCombat.css';

/** Counts from which the number gets larger, heavier and more torn. */
const STEPS = [10, 25, 50, 100] as const;
export const streakStep = (count: number): number => STEPS.filter((from) => count >= from).length;

/** Empty space left of each digit from 0 to 9 in ems: the number moves by it and stands flush with the words. */
const BEARING = [0.04, 0.07, 0.05, 0.04, 0.02, 0.05, 0.04, 0.05, 0.04, 0.04] as const;
const WHAT = { wreckage: labels.props, backfire: labels.trap } as const;
const isKills = (kind: ActionStamp['kind']) => kind !== 'wreckage' && kind !== 'backfire';

function stampOf(s: HudState): ActionStamp | null {
  const { actionStamp } = s;
  if (s.flow !== 'playing' || s.openStation || s.conversation || s.hp <= 0 || s.scene === 'hub') return null;
  if (!actionStamp || (!s.settings.combatText && !isKills(actionStamp.kind))) return null;
  return actionStamp;
}
const drawing = (path: SVGElement) =>
  svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }, path);

/** The one counter of kills in a row, broken objects and hazard kills. Spec: combat-feel. */
export function createActionAnnouncement(): Part {
  const number = createStreakNumber();
  const tear = createStreakTear();
  const count = h('span', { class: 'ac-count' }, number.el, ...tear.els);
  const path = svg('path', {});
  const light = drawing(path);
  const rows = h('span', { class: 'ac-rows' });
  rows.append(light);
  const field = h('span', { class: 'ac-field' });
  field.append(drawing(svg('path', { d: EDGE })));
  const title = h('span', { class: 'ac-title' });
  const caption = h('span', { class: 'ac-caption' });
  const plate = h(
    'div',
    { class: 'ac-plate', 'aria-hidden': 'true', 'data-hud-region': 'streak' },
    field,
    count,
    rows,
    h('span', { class: 'ac-words' }, title, caption),
  );
  const live = h('span', { class: 'ac-live', role: 'status', 'aria-atomic': 'true' });
  const el = h('div', { class: 'action-combat', 'data-testid': 'action-combat', hidden: true }, plate, live);
  let prev: ActionStamp | null = null;
  let step = -1;
  let first = -1;

  function clear() {
    if (!prev) return;
    setHidden(el, true);
    setText(live, '');
    tear.stop();
    prev = null;
  }
  function name(kind: ActionStamp['kind'], value: number) {
    const what = kind === 'wreckage' || kind === 'backfire' ? WHAT[kind] : labels.kills;
    setText(title, labels[kind]);
    setText(caption, what);
    setText(live, `${labels[kind]}. ${what} ${value}`);
    setAttr(el, 'data-kind', kind);
  }
  /** Returns whether the count crossed into another step. */
  function draw(value: number): boolean {
    number.write(value);
    if (number.first() !== first) {
      first = number.first();
      count.style.transform = `translateX(${-(BEARING[first] ?? 0)}em)`;
    }
    setAttr(el, 'data-long', value > 999 ? 'true' : null);
    const next = streakStep(value);
    if (next === step) return false;
    step = next;
    setAttr(el, 'data-step', String(step));
    setAttr(path, 'd', ROWS[step] ?? '');
    return true;
  }
  return {
    el,
    dispose: tear.stop,
    update(s) {
      const stamp = stampOf(s);
      if (!stamp) return clear();
      const { reducedMotion, reduceFlashing, combatText } = s.settings;
      const still = reducedMotion || reduceFlashing || !combatText;
      setAttr(el, 'data-still', String(still));
      setAttr(el, 'data-words', String(combatText));
      if (still) tear.stop();
      if (stamp === prev) return;
      const value = Math.min(stamp.count, LARGEST);
      if (stamp.kind !== prev?.kind) name(stamp.kind, value);
      if (stamp.count !== prev?.count) {
        const promoted = draw(value);
        if (!still) tear.play(value, step, performance.now(), promoted);
      }
      if (stamp.remaining !== prev?.remaining)
        light.style.transform = `translateX(${(stamp.remaining - 1) * 100}%)`;
      if (!prev) setHidden(el, false);
      prev = stamp;
    },
  };
}
