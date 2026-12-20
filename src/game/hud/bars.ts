/** Health and energy bars (bottom-left) plus the two thin opposed meters (compliance, friction). */
import type { HudVitalsView } from '../contracts';
import { h, setAttr, setStyle, setText } from './dom';
import type { Part } from './part';
import { labelsFor, pct } from './strings';

export type VitalsPart = Omit<Part, 'update'> & { update(s: HudVitalsView): void };

const BARS_LEVEL_STYLE_TESTID = 'bars-level-style';

const BARS_LEVEL_CSS = `
.bars-head {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 4px;
}
.bar-level {
  display: inline-flex;
  align-items: center;
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.08em;
  color: #f5f5f7;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  padding: 2px 6px;
  white-space: nowrap;
}
`;

function formatLevelBadge(level: number): string {
  const safe = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return `LV ${String(safe).padStart(2, '0')}`;
}

function mountBarsLevelStyle(fallbackRoot?: HTMLElement | null): void {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${BARS_LEVEL_STYLE_TESTID}]`)
      : null;
  if (existing) return;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', BARS_LEVEL_STYLE_TESTID);
  styleEl.textContent = BARS_LEVEL_CSS;
  host.append(styleEl);
}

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

export function createBars(): VitalsPart {
  const level = h('span', {
    class: 'bar-level mono',
    'data-testid': 'hud-player-level',
    'data-level': '1',
    text: 'LV 01',
  });
  const head = h('div', { class: 'bars-head' }, level);
  const hp = bar('hud-hp', 'bar-hp');
  const en = bar('hud-energy', 'bar-energy');
  const el = h('div', { class: 'bars' }, head, hp.el, en.el);
  mountBarsLevelStyle(el);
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
    update(s: HudVitalsView) {
      const playerLevel = Number.isFinite(s.character?.level)
        ? Math.max(1, Math.floor(s.character?.level ?? 1))
        : 1;
      setText(level, formatLevelBadge(playerLevel));
      setAttr(level, 'data-level', String(playerLevel));
      const l = labelsFor(s.decay);
      patch(hp, l.health, s.hp, s.hpMax);
      patch(en, l.energy, s.energy, s.energyMax);
    },
  };
}

/** Two thin meters grow from the middle in opposite directions: compliance to the left, friction to the right. */
export function createMeters(): VitalsPart {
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
    update(s: HudVitalsView) {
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
