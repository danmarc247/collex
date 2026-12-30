import type { ActionStamp } from '../contracts/hudState';
import { actionCombat as labels } from '../contracts/strings/playing';
import { h, setAttr, setHidden, setText } from './dom';
import type { Part } from './part';
import './actionCombat.css';

/** A continuous bevel behind the type face. Leave the live region free of repeated glyphs. */
function casting(name: string) {
  const layers = Array.from({ length: 5 }, () => h('span', { 'aria-hidden': 'true' }));
  const el = h('span', { class: name }, ...layers);
  return {
    el,
    write(value: string) {
      for (const layer of layers) setText(layer, value);
    },
  };
}

export function createActionAnnouncement(): Part {
  const number = casting('ac-number');
  const title = casting('ac-title');
  const caption = h('span', { class: 'ac-caption' });
  const fill = h('span', { class: 'ac-fill' });
  const plate = h(
    'div',
    { class: 'ac-plate', 'aria-hidden': 'true' },
    number.el,
    h('div', { class: 'ac-copy' }, caption, title.el, h('span', { class: 'ac-track' }, fill)),
  );
  const live = h('span', { class: 'ac-live', role: 'status', 'aria-atomic': 'true' });
  const el = h('div', { class: 'action-combat', 'data-testid': 'action-combat', hidden: true }, plate, live);
  let prev: ActionStamp | null = null;
  return {
    el,
    update(s) {
      const stamp =
        s.flow === 'playing' &&
        s.settings.combatText &&
        !s.openStation &&
        !s.conversation &&
        s.hp > 0 &&
        s.scene !== 'hub'
          ? s.actionStamp
          : null;
      if (!stamp) {
        if (prev) {
          setHidden(el, true);
          setText(live, '');
          prev = null;
        }
        return;
      }
      const still = s.settings.reducedMotion || s.settings.reduceFlashing;
      setAttr(el, 'data-still', String(still));
      if (stamp === prev) return;
      const { kind, count, remaining } = stamp;
      if (kind !== prev?.kind) {
        const what = kind === 'wreckage' ? labels.props : kind === 'backfire' ? labels.trap : labels.kills;
        title.write(labels[kind]);
        setText(caption, what);
        setText(live, `${labels[kind]}. ${what} ${count}`);
        setAttr(el, 'data-kind', kind);
        // Alternate names to replay the stamp on promotion without a forced DOM layout.
        setAttr(el, 'data-strike', el.getAttribute('data-strike') === 'a' ? 'b' : 'a');
      }
      if (count !== prev?.count) number.write(String(count).padStart(2, '0'));
      if (remaining !== prev?.remaining) fill.style.transform = `scaleX(${remaining})`;
      if (!prev) setHidden(el, false);
      prev = stamp;
    },
  };
}
