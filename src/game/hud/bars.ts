/** Health and energy bars (bottom-left), Sector 2 thermal/heat-shield gauges, plus opposed meters. */
import type { HudVitalsView } from '../contracts';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import type { Part } from './part';
import { createRollingText } from './rollingText';
import type { HudState, Sector2HazardHudState } from './state';
import { FINALE_VITALS, labelsFor, pct, STR } from './strings';

export type VitalsHudInput = HudVitalsView & {
  readonly map?: HudState['map'];
  readonly sector2?: Sector2HazardHudState | null;
};
export type VitalsPart = Omit<Part, 'update'> & { update(s: VitalsHudInput): void };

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
  color: var(--ui-ink);
  background: var(--ui-surface-elevated);
  border: 1px solid var(--ui-border-subtle);
  padding: 2px 6px;
  white-space: nowrap;
}
.bar-thermal .bar-fill {
  background: repeating-linear-gradient(90deg, var(--ui-accent-warn) 0 6px, var(--ui-warn-line) 6px 8px);
}
.bar-thermal.is-overheated .bar-fill {
  background: repeating-linear-gradient(90deg, var(--ui-danger-fill) 0 6px, var(--ui-danger-line) 6px 8px);
}
.bar-thermal.is-overheated .bar-label,
.bar-thermal.is-overheated .bar-num {
  color: var(--ui-danger-soft);
}
.bar-heat-shield .bar-fill {
  background: repeating-linear-gradient(90deg, var(--ui-status-cold) 0 6px, var(--ui-status-cold-line) 6px 8px);
}
.bar-heat-shield .bar-label {
  color: var(--ui-status-cold);
}
`;

const ROMAN_TIERS = ['0', 'I', 'II', 'III'] as const;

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
  return { el, label, num, roll: createRollingText(num), fill, track };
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
  const thermal = bar('hud-sector2-thermal', 'bar-thermal');
  const heatShield = bar('hud-sector2-heat-shield', 'bar-heat-shield');
  setHidden(thermal.el, true);
  setHidden(heatShield.el, true);
  const el = h('div', { class: 'bars' }, head, hp.el, en.el, thermal.el, heatShield.el);
  mountBarsLevelStyle(el);
  const patch = (b: ReturnType<typeof bar>, label: string, v: number, max: number) => {
    const p = pct(v, max);
    setText(b.label, label);
    const text = (shown: number) => `${Math.ceil(shown)} / ${Math.ceil(max)}`;
    // Energy moves all the time and is read as it is; health rolls.
    if (b === hp) b.roll.set(Math.ceil(v), text);
    else setText(b.num, text(v));
    setStyle(b.fill, 'width', `${p}%`);
    setAttr(b.track, 'aria-valuenow', String(p));
    setAttr(b.track, 'aria-label', label);
    setAttr(b.el, 'data-percent', String(p));
  };
  return {
    el,
    update(s: VitalsHudInput) {
      const playerLevel = Number.isFinite(s.character?.level)
        ? Math.max(1, Math.floor(s.character?.level ?? 1))
        : 1;
      setText(level, formatLevelBadge(playerLevel));
      setAttr(level, 'data-level', String(playerLevel));
      const l = s.map?.finale ? FINALE_VITALS : labelsFor(s.decay);
      patch(hp, l.health, s.hp, s.hpMax);
      patch(en, l.energy, s.energy, s.energyMax);

      const s2 = s.sector2 ?? null;
      const showThermal = s2 !== null && s2.zoneId !== 'hub_foundry';
      setHidden(thermal.el, !showThermal);
      if (showThermal && s2) {
        const thermalVal = Math.max(0, Math.min(100, Number.isFinite(s2.thermalMeter) ? s2.thermalMeter : 0));
        const thermalPct = pct(thermalVal, 100);
        const thermalLabel = s2.overheated ? STR.outpost2.thermalOverheatLabel : STR.outpost2.thermalLabel;
        setText(thermal.label, thermalLabel);
        const supplies = [
          s2.coolantVials > 0 ? STR.outpost2.vials(s2.coolantVials) : '',
          s2.cleatSteps > 0 ? STR.outpost2.cleatsWorn(Math.ceil(s2.cleatSteps / 60)) : '',
        ].filter(Boolean);
        const heat = `${Math.round(thermalVal)} / 100${s2.overheated ? ' OVERHEAT' : ''}`;
        setText(thermal.num, [heat, ...supplies].join(' · '));
        setStyle(thermal.fill, 'width', `${thermalPct}%`);
        setAttr(thermal.track, 'aria-valuenow', String(thermalPct));
        setAttr(thermal.track, 'aria-label', thermalLabel);
        setAttr(thermal.el, 'data-percent', String(thermalPct));
        setAttr(thermal.el, 'data-overheated', s2.overheated ? 'true' : 'false');
        setAttr(thermal.el, 'data-zone-id', s2.zoneId);
        toggleClass(thermal.el, 'is-overheated', s2.overheated);
      } else {
        toggleClass(thermal.el, 'is-overheated', false);
        setAttr(thermal.el, 'data-overheated', 'false');
      }

      const showShield = s2 !== null && s2.heatShieldTier > 0;
      setHidden(heatShield.el, !showShield);
      if (showShield && s2) {
        const tierLabel = ROMAN_TIERS[s2.heatShieldTier] ?? String(s2.heatShieldTier);
        const maxCharge = Math.max(1, Number.isFinite(s2.heatShieldMaxCharge) ? s2.heatShieldMaxCharge : 1);
        const curCharge = Math.max(0, Number.isFinite(s2.heatShieldCharge) ? s2.heatShieldCharge : 0);
        const remTicks = Math.max(
          0,
          Math.floor(Number.isFinite(s2.heatShieldRemainingTicks) ? s2.heatShieldRemainingTicks : 0),
        );
        const remSec = Math.ceil(remTicks / 60);
        const shieldPct = pct(curCharge, maxCharge);
        const shieldLabel = `HEAT SHIELD MK-${tierLabel}`;
        setText(heatShield.label, shieldLabel);
        setText(heatShield.num, `${Math.ceil(curCharge)} / ${Math.ceil(maxCharge)} · ${remSec}s`);
        setStyle(heatShield.fill, 'width', `${shieldPct}%`);
        setAttr(heatShield.track, 'aria-valuenow', String(shieldPct));
        setAttr(heatShield.track, 'aria-label', shieldLabel);
        setAttr(heatShield.el, 'data-percent', String(shieldPct));
        setAttr(heatShield.el, 'data-tier', String(s2.heatShieldTier));
        setAttr(heatShield.el, 'data-remaining-ticks', String(remTicks));
      }
    },
  };
}

/** Two thin meters grow from the middle in opposite directions: compliance to the left, friction to the right. */
export function createMeters(): VitalsPart {
  const cLabel = h('span', { class: 'meter-label' });
  const fLabel = h('span', { class: 'meter-label' });
  const cNum = h('span', { class: 'meter-num' });
  const fNum = h('span', { class: 'meter-num' });
  const cRoll = createRollingText(cNum);
  const fRoll = createRollingText(fNum);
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
      cRoll.set(c, (v) => String(Math.round(v)));
      fRoll.set(f, (v) => String(Math.round(v)));
      setStyle(cFill, 'width', `${c}%`);
      setStyle(fFill, 'width', `${f}%`);
    },
  };
}
