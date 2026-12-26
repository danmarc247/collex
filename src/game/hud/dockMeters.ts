/** Compliance and Friction as one thin split line under the dock, and the spoken names of the dock's bars. */
import type { HudVitalsView } from '../contracts';
import { h, setAttr, setHidden } from './dom';
import { labelsFor } from './strings';

const barState = new WeakMap<HTMLElement, { label: string; value: number }>();

/** Gives a bar its name and value for screen readers. */
export function describeBar(track: HTMLElement, label: string, percent: number): void {
  const rounded = Math.round(percent);
  const cached = barState.get(track);
  if (cached) {
    if (cached.label === label && cached.value === rounded) return;
    if (cached.label !== label) {
      cached.label = label;
      setAttr(track, 'aria-label', label);
    }
    if (cached.value !== rounded) {
      cached.value = rounded;
      setAttr(track, 'aria-valuenow', String(rounded));
    }
    return;
  }
  barState.set(track, { label, value: rounded });
  setAttr(track, 'role', 'progressbar');
  setAttr(track, 'aria-label', label);
  setAttr(track, 'aria-valuemin', '0');
  setAttr(track, 'aria-valuemax', '100');
  setAttr(track, 'aria-valuenow', String(rounded));
}

function half(side: 'l' | 'r', name: 'comp' | 'fric') {
  const fill = h('div', { class: `dock-meter-fill dock-meter-${name}` });
  const track = h('div', { class: `dock-meter-half dock-meter-half-${side}` }, fill);
  let lastLabel = '';
  let lastPercent = -1;
  return {
    track,
    set(label: string, value: number): void {
      const percent = Math.round(Math.max(0, Math.min(100, value)));
      if (label === lastLabel && percent === lastPercent) return;
      if (percent !== lastPercent) {
        lastPercent = percent;
        fill.style.setProperty('width', `${percent}%`);
      }
      lastLabel = label;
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
      class: 'dock-meters',
      'data-hud-region': 'meters',
      role: 'group',
      'aria-label': 'Compliance and Friction',
    },
    compliance.track,
    friction.track,
  );
  let initialized = false;
  let lastStage = -1;
  let lastCompliance = Number.NaN;
  let lastFriction = Number.NaN;
  let lastDecay = Number.NaN;
  let lastHidden: boolean | null = null;
  return {
    el,
    update(
      s: Pick<HudVitalsView, 'compliance' | 'friction' | 'decay'> & {
        readonly onboardingStage?: 0 | 1 | 2 | 3;
      },
    ): void {
      const stage = s.onboardingStage ?? 3;
      if (
        initialized &&
        stage === lastStage &&
        s.compliance === lastCompliance &&
        s.friction === lastFriction &&
        s.decay === lastDecay
      ) {
        return;
      }
      initialized = true;
      lastStage = stage;
      lastCompliance = s.compliance;
      lastFriction = s.friction;
      lastDecay = s.decay;
      const hidden = stage === 0 || (stage === 1 && s.compliance === 0 && s.friction === 0);
      if (hidden !== lastHidden) {
        lastHidden = hidden;
        setHidden(el, hidden);
      }
      const labels = labelsFor(s.decay);
      compliance.set(labels.compliance, s.compliance);
      friction.set(labels.friction, s.friction);
    },
  };
}
