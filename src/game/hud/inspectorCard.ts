/** The rogue inspector in words: who, from which side, what they do and what could be tried. No key, no menu. */
import type { InspectorHudState } from '../contracts/inspectorHud';
import { inspectorText as text } from '../contracts/strings/rogueInspectors';
import { h, setHidden, setStyle, setText } from './dom';
import { createInspectorMarkerSource } from './minimap/inspectorMarker';
import type { Part } from './part';
import './inspectorCard.css';

/** Direction on the screen in degrees, 0 is up. The camera looks from `azimuth`. */
export function screenAngle(dx: number, dz: number, azimuth: number): number {
  const cos = Math.cos(azimuth);
  const sin = Math.sin(azimuth);
  return (Math.atan2(dx * cos - dz * sin, -(dx * sin + dz * cos)) * 180) / Math.PI;
}

/** The arrow turns in steps, so that a small move does not redraw it. */
const TURN = 15;

export function createInspectorCard(): Part {
  const title = h('span', { class: 'inspector-title', text: text.title });
  const arrow = h('span', { class: 'inspector-arrow', 'aria-hidden': 'true', text: '\u25b2' });
  const side = h('span', { 'data-testid': 'inspector-side' });
  const where = h('span', { class: 'inspector-where' }, side, arrow);
  const name = h('p', { class: 'inspector-name', 'data-testid': 'inspector-name' });
  const line = h('p', { class: 'inspector-line', 'data-testid': 'inspector-line' });
  // Read out when a phase begins; the seconds below it are not.
  const spoken = h(
    'div',
    { role: 'status' },
    h('header', { class: 'inspector-head' }, title, where),
    name,
    line,
  );
  const challenge = h('p', { class: 'inspector-challenge', 'data-testid': 'inspector-challenge' });
  const result = h('p', { class: 'inspector-result', 'data-testid': 'inspector-result' });
  const el = h(
    'section',
    { class: 'inspector-card', hidden: true, 'aria-label': text.title, 'data-testid': 'inspector-card' },
    spoken,
    challenge,
    result,
  );
  const markers = createInspectorMarkerSource();
  let shown: InspectorHudState | null = null;
  let turned = Number.NaN;

  function fill(s: InspectorHudState): void {
    const over = s.phase === 'beaten';
    el.dataset.phase = s.phase;
    setText(side, s.phase === 'near' ? s.side : '');
    setHidden(where, over);
    setText(name, text.plate(s.name));
    setText(line, over ? text.closed(s.beaten) : text.technique(s.technique));
    setHidden(challenge, over);
    setText(challenge, text.challenge(s.challenge));
    const left = s.seconds === null ? '' : text.secondsLeft(s.seconds);
    const now = over ? text.asked(!s.missed, s.challenges) : s.missed ? text.missed : left;
    setText(result, now);
    setHidden(result, now === '');
  }

  return {
    el,
    update({ inspector = null, me, azimuth }) {
      if (inspector !== shown) {
        shown = inspector;
        markers.update(inspector);
        setHidden(el, !inspector?.card);
        if (inspector) fill(inspector);
      }
      if (!inspector?.card || inspector.phase === 'beaten') return;
      const angle = screenAngle(inspector.x - me.x, inspector.z - me.z, azimuth);
      const step = Math.round(angle / TURN) * TURN;
      if (step === turned) return;
      turned = step;
      setStyle(arrow, 'transform', `rotate(${step}deg)`);
    },
    dispose: markers.dispose,
  };
}
