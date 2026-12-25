/** Compliance and Friction as one thin split line under the dock, and the spoken names of the dock's bars. */
import type { HudVitalsView } from '../contracts';
import { h, setAttr, setHidden, setStyle } from './dom';
import { labelsFor } from './strings';

/** Gives a bar its name and value for screen readers. */
export function describeBar(track: HTMLElement, label: string, percent: number): void {
  setAttr(track, 'role', 'progressbar');
  setAttr(track, 'aria-label', label);
  setAttr(track, 'aria-valuemin', '0');
  setAttr(track, 'aria-valuemax', '100');
  setAttr(track, 'aria-valuenow', String(Math.round(percent)));
}

function half(side: 'l' | 'r', name: 'comp' | 'fric') {
  const fill = h('div', { class: `ad-meter-fill ad-meter-${name}` });
  const track = h('div', { class: `ad-meter-half ad-meter-half-${side}` }, fill);
  return {
    track,
    set(label: string, value: number): void {
      const percent = Math.round(Math.max(0, Math.min(100, value)));
      setStyle(fill, 'width', `${percent}%`);
      describeBar(track, label, percent);
      setAttr(track, 'title', `${label} ${percent}`);
    },
  };
}

export function createDockMeters() {
  const compliance = half('l', 'comp');
  const friction = half('r', 'fric');
  const el = h(
    'div',
    {
      class: 'ad-meters',
      'data-hud-region': 'meters',
      role: 'group',
      'aria-label': 'Compliance and Friction',
    },
    compliance.track,
    friction.track,
  );
  return {
    el,
    update(
      s: Pick<HudVitalsView, 'compliance' | 'friction' | 'decay'> & {
        readonly onboardingStage?: 0 | 1 | 2 | 3;
      },
    ): void {
      const stage = s.onboardingStage ?? 3;
      setHidden(el, stage === 0 || (stage === 1 && s.compliance === 0 && s.friction === 0));
      const labels = labelsFor(s.decay);
      compliance.set(labels.compliance, s.compliance);
      friction.set(labels.friction, s.friction);
    },
  };
}
