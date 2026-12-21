/**
 * Read-only Swiss-brutalist Proving Bay Live DPS Telemetry HUD card (`src/game/hud/provingReadout.ts`).
 *
 * Displays active target preset, rolling 5s DPS, peak crit, total hits, total damage,
 * and active ailment badges from pure `ProvingTelemetry` / `ProvingBaySnapshot` data.
 * Never reads or mutates ECS or simulation state.
 */
import type {
  ProvingAilment,
  ProvingBaySnapshot,
  ProvingMode,
  ProvingTelemetry,
} from '../../sim/systems/provingBay';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';

export const PROVING_PRESET_LABELS: Readonly<Record<ProvingMode, string>> = Object.freeze({
  single_standin: 'SINGLE PROXY FRAME',
  three_pack_cluster: '3-PACK CLUSTER',
  armored_elite: 'ARMORED ELITE',
});

export const PROVING_AILMENT_BADGE_ORDER: readonly ProvingAilment[] = Object.freeze([
  'burn',
  'shock',
  'corrosive',
  'cryo',
  'stagger',
]);

export const PROVING_AILMENT_LABELS: Readonly<Record<ProvingAilment, string>> = Object.freeze({
  burn: 'BURN',
  shock: 'SHOCK',
  corrosive: 'CORROSIVE',
  cryo: 'CRYO',
  stagger: 'STAGGER',
});

const PRESET_ACCENT_COLOR: Readonly<Record<ProvingMode, string>> = Object.freeze({
  single_standin: '#18e0d0',
  three_pack_cluster: '#ffb347',
  armored_elite: '#ff5c72',
});

const AILMENT_ACTIVE_COLOR: Readonly<Record<ProvingAilment, string>> = Object.freeze({
  burn: '#ffb347',
  shock: '#18e0d0',
  corrosive: '#a3e635',
  cryo: '#7dd3fc',
  stagger: '#f5f5f7',
});

const ZERO_TELEMETRY: ProvingTelemetry = Object.freeze({
  rollingDps: 0,
  windowDamage: 0,
  peakCrit: 0,
  totalHits: 0,
  totalCritHits: 0,
  totalDamage: 0,
  activeAilments: Object.freeze([]),
  ailmentBuildup: Object.freeze({ stagger: 0, shock: 0, burn: 0, corrosive: 0, cryo: 0 }),
  ailmentProcs: Object.freeze({ stagger: 0, shock: 0, burn: 0, corrosive: 0, cryo: 0 }),
  totalAilmentProcs: 0,
});

export type ProvingReadoutInput = ProvingBaySnapshot | (ProvingTelemetry & { readonly mode?: ProvingMode });

export interface ProvingReadoutOptions {
  readonly visible?: boolean;
  readonly initialMode?: ProvingMode;
}

export interface ProvingReadout {
  readonly el: HTMLElement;
  update(input: ProvingReadoutInput | null, mode?: ProvingMode): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  dispose(): void;
}

interface AilmentBadgeRef {
  readonly root: HTMLElement;
  readonly state: HTMLElement;
  readonly label: HTMLElement;
  readonly procs: HTMLElement;
}

function isProvingBaySnapshot(input: ProvingReadoutInput): input is ProvingBaySnapshot {
  return 'telemetry' in input && typeof input.telemetry === 'object' && input.telemetry !== null;
}

function safeNonNeg(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function formatDps(value: number): string {
  return safeNonNeg(value).toFixed(1);
}

function formatDamage(value: number): string {
  const clean = Math.round(safeNonNeg(value) * 10) / 10;
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}

function formatHits(value: number): string {
  return String(Math.floor(safeNonNeg(value)));
}

function applyCardChrome(el: HTMLElement): void {
  setStyle(el, 'position', 'fixed');
  setStyle(el, 'top', '76px');
  setStyle(el, 'right', '16px');
  setStyle(el, 'z-index', '15');
  setStyle(el, 'width', '296px');
  setStyle(el, 'max-width', 'calc(100vw - 24px)');
  setStyle(el, 'pointer-events', 'none');
  setStyle(el, 'background', 'rgba(10, 10, 12, 0.94)');
  setStyle(el, 'border', '1px solid #4a4e58');
  setStyle(el, 'border-radius', '0');
  setStyle(el, 'color', '#f5f5f7');
  setStyle(el, 'font-family', 'var(--font-body, "Inter", "Noto Sans", system-ui, sans-serif)');
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'line-height', '1.35');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
}

function createMetricCell(
  labelText: string,
  testId: string,
  valueFontSize: string,
  rightBorder: boolean,
  bottomBorder: boolean,
): { cell: HTMLElement; valueEl: HTMLElement } {
  const labelEl = h('span', { class: 'proving-metric-label', text: labelText });
  setStyle(labelEl, 'display', 'block');
  setStyle(labelEl, 'font-size', '12px');
  setStyle(labelEl, 'font-weight', '700');
  setStyle(labelEl, 'letter-spacing', '0.08em');
  setStyle(labelEl, 'color', '#b4b4be');
  setStyle(labelEl, 'text-transform', 'uppercase');

  const valueEl = h('span', { class: 'proving-metric-value', 'data-testid': testId, text: '0' });
  setStyle(valueEl, 'display', 'block');
  setStyle(valueEl, 'margin-top', '2px');
  setStyle(valueEl, 'font-family', 'var(--font-mono, "IBM Plex Mono", ui-monospace, monospace)');
  setStyle(valueEl, 'font-size', valueFontSize);
  setStyle(valueEl, 'font-weight', '700');
  setStyle(valueEl, 'line-height', '1.15');
  setStyle(valueEl, 'font-variant-numeric', 'tabular-nums');
  setStyle(valueEl, 'color', '#f5f5f7');

  const cell = h('div', { class: 'proving-metric' }, labelEl, valueEl);
  setStyle(cell, 'padding', '8px 10px');
  setStyle(cell, 'border-right', rightBorder ? '1px solid #3a3d45' : 'none');
  setStyle(cell, 'border-bottom', bottomBorder ? '1px solid #3a3d45' : 'none');

  return { cell, valueEl };
}

/** Creates a compact read-only Proving Bay DPS telemetry HUD card. */
export function createProvingReadout(options?: ProvingReadoutOptions): ProvingReadout {
  let visible = options?.visible ?? false;
  let currentMode: ProvingMode = options?.initialMode ?? 'single_standin';
  let disposed = false;

  const titleEl = h('span', { class: 'proving-title', text: 'PROVING BAY // DPS' });
  setStyle(titleEl, 'font-size', '12px');
  setStyle(titleEl, 'font-weight', '700');
  setStyle(titleEl, 'letter-spacing', '0.1em');
  setStyle(titleEl, 'color', '#f5f5f7');
  setStyle(titleEl, 'text-transform', 'uppercase');

  const presetEl = h('span', {
    class: 'proving-preset',
    'data-testid': 'proving-preset',
    text: PROVING_PRESET_LABELS[currentMode],
  });
  setStyle(presetEl, 'font-family', 'var(--font-mono, "IBM Plex Mono", ui-monospace, monospace)');
  setStyle(presetEl, 'font-size', '12px');
  setStyle(presetEl, 'font-weight', '700');
  setStyle(presetEl, 'letter-spacing', '0.06em');
  setStyle(presetEl, 'padding', '2px 6px');
  setStyle(presetEl, 'border', `1px solid ${PRESET_ACCENT_COLOR[currentMode]}`);
  setStyle(presetEl, 'color', PRESET_ACCENT_COLOR[currentMode]);
  setStyle(presetEl, 'background', '#050507');

  const headerEl = h('header', { class: 'proving-header' }, titleEl, presetEl);
  setStyle(headerEl, 'display', 'flex');
  setStyle(headerEl, 'align-items', 'center');
  setStyle(headerEl, 'justify-content', 'space-between');
  setStyle(headerEl, 'gap', '8px');
  setStyle(headerEl, 'padding', '8px 10px');
  setStyle(headerEl, 'border-bottom', '1px solid #4a4e58');
  setStyle(headerEl, 'background', '#050507');

  const dpsCell = createMetricCell('ROLLING 5S DPS', 'proving-rolling-dps', '20px', true, true);
  setText(dpsCell.valueEl, '0.0');
  setStyle(dpsCell.valueEl, 'color', '#18e0d0');

  const critCell = createMetricCell('PEAK CRIT', 'proving-peak-crit', '20px', false, true);
  setStyle(critCell.valueEl, 'color', '#ffb347');

  const hitsCell = createMetricCell('TOTAL HITS', 'proving-total-hits', '16px', true, false);
  const dmgCell = createMetricCell('TOTAL DAMAGE', 'proving-total-damage', '16px', false, false);

  const gridEl = h(
    'div',
    { class: 'proving-grid' },
    dpsCell.cell,
    critCell.cell,
    hitsCell.cell,
    dmgCell.cell,
  );
  setStyle(gridEl, 'display', 'grid');
  setStyle(gridEl, 'grid-template-columns', 'repeat(2, minmax(0, 1fr))');
  setStyle(gridEl, 'border-bottom', '1px solid #3a3d45');

  const ailmentsHeading = h('span', { class: 'proving-ailments-label', text: 'ACTIVE AILMENTS' });
  setStyle(ailmentsHeading, 'display', 'block');
  setStyle(ailmentsHeading, 'margin-bottom', '6px');
  setStyle(ailmentsHeading, 'font-size', '12px');
  setStyle(ailmentsHeading, 'font-weight', '700');
  setStyle(ailmentsHeading, 'letter-spacing', '0.08em');
  setStyle(ailmentsHeading, 'color', '#b4b4be');

  const badgesRow = h('div', {
    class: 'proving-ailments-list',
    'data-testid': 'proving-ailments',
    role: 'list',
    'aria-label': 'Active status ailments',
  });
  setStyle(badgesRow, 'display', 'flex');
  setStyle(badgesRow, 'flex-wrap', 'wrap');
  setStyle(badgesRow, 'gap', '5px');

  const badgeRefs = {} as Record<ProvingAilment, AilmentBadgeRef>;
  for (const ailment of PROVING_AILMENT_BADGE_ORDER) {
    const stateEl = h('span', { class: 'proving-ailment-state', 'aria-hidden': 'true', text: '○' });
    const nameEl = h('span', { class: 'proving-ailment-name', text: PROVING_AILMENT_LABELS[ailment] });
    const procsEl = h('span', { class: 'proving-ailment-procs', text: '' });
    setHidden(procsEl, true);

    const badgeEl = h(
      'span',
      {
        class: `proving-ailment proving-ailment-${ailment}`,
        role: 'listitem',
        'data-testid': `proving-ailment-${ailment}`,
        'data-ailment': ailment,
        'data-active': 'false',
        'data-procs': '0',
        'data-buildup': '0',
      },
      stateEl,
      nameEl,
      procsEl,
    );
    setStyle(badgeEl, 'display', 'inline-flex');
    setStyle(badgeEl, 'align-items', 'center');
    setStyle(badgeEl, 'gap', '4px');
    setStyle(badgeEl, 'padding', '2px 6px');
    setStyle(badgeEl, 'font-family', 'var(--font-mono, "IBM Plex Mono", ui-monospace, monospace)');
    setStyle(badgeEl, 'font-size', '12px');
    setStyle(badgeEl, 'font-weight', '600');
    setStyle(badgeEl, 'font-variant-numeric', 'tabular-nums');
    setStyle(badgeEl, 'background', '#121318');
    setStyle(badgeEl, 'border', '1px solid #3a3d45');
    setStyle(badgeEl, 'color', '#a1a1aa');

    badgeRefs[ailment] = { root: badgeEl, state: stateEl, label: nameEl, procs: procsEl };
    badgesRow.append(badgeEl);
  }

  const ailmentsSection = h('div', { class: 'proving-ailments' }, ailmentsHeading, badgesRow);
  setStyle(ailmentsSection, 'padding', '8px 10px');

  const el = h(
    'section',
    {
      class: 'proving-readout',
      role: 'region',
      'aria-label': 'Proving Bay Live DPS Telemetry',
      'aria-live': 'polite',
      'data-testid': 'proving-readout',
      'data-mode': currentMode,
      'data-visible': visible ? 'true' : 'false',
      hidden: !visible,
    },
    headerEl,
    gridEl,
    ailmentsSection,
  );
  applyCardChrome(el);
  setHidden(el, !visible);

  const applyTelemetry = (telemetry: ProvingTelemetry, mode: ProvingMode): void => {
    currentMode = mode;
    setAttr(el, 'data-mode', mode);
    setText(presetEl, PROVING_PRESET_LABELS[mode]);
    const presetAccent = PRESET_ACCENT_COLOR[mode];
    setStyle(presetEl, 'border', `1px solid ${presetAccent}`);
    setStyle(presetEl, 'color', presetAccent);

    setText(dpsCell.valueEl, formatDps(telemetry.rollingDps));
    setText(critCell.valueEl, formatDamage(telemetry.peakCrit));
    setText(hitsCell.valueEl, formatHits(telemetry.totalHits));
    setText(dmgCell.valueEl, formatDamage(telemetry.totalDamage));

    const activeSet = new Set<ProvingAilment>(telemetry.activeAilments);
    for (const ailment of PROVING_AILMENT_BADGE_ORDER) {
      const ref = badgeRefs[ailment];
      const active = activeSet.has(ailment);
      const procs = Math.floor(safeNonNeg(telemetry.ailmentProcs[ailment] ?? 0));
      const buildup = Math.round(safeNonNeg(telemetry.ailmentBuildup[ailment] ?? 0) * 10) / 10;

      toggleClass(ref.root, 'is-active', active);
      setAttr(ref.root, 'data-active', active ? 'true' : 'false');
      setAttr(ref.root, 'data-procs', String(procs));
      setAttr(ref.root, 'data-buildup', String(buildup));
      setText(ref.state, active ? '●' : '○');

      if (procs > 0) {
        setText(ref.procs, `×${procs}`);
        setHidden(ref.procs, false);
      } else {
        setText(ref.procs, '');
        setHidden(ref.procs, true);
      }

      if (active) {
        const accent = AILMENT_ACTIVE_COLOR[ailment];
        setStyle(ref.root, 'border', `1px solid ${accent}`);
        setStyle(ref.root, 'color', accent);
        setStyle(ref.root, 'background', '#181a20');
      } else {
        setStyle(ref.root, 'border', '1px solid #3a3d45');
        setStyle(ref.root, 'color', '#a1a1aa');
        setStyle(ref.root, 'background', '#121318');
      }
    }
  };

  return {
    el,
    update(input: ProvingReadoutInput | null, mode?: ProvingMode) {
      if (disposed) return;
      if (input === null) {
        applyTelemetry(ZERO_TELEMETRY, mode ?? currentMode);
        return;
      }
      if (isProvingBaySnapshot(input)) {
        applyTelemetry(input.telemetry, mode ?? input.mode);
      } else {
        applyTelemetry(input, mode ?? input.mode ?? currentMode);
      }
    },
    setVisible(on: boolean) {
      if (disposed) return;
      visible = on;
      setHidden(el, !on);
      setAttr(el, 'data-visible', on ? 'true' : 'false');
    },
    isVisible: () => visible,
    dispose() {
      if (disposed) return;
      disposed = true;
      visible = false;
      setHidden(el, true);
      setAttr(el, 'data-visible', 'false');
      if (typeof el.remove === 'function') {
        el.remove();
      } else if (el.parentElement && typeof el.parentElement.removeChild === 'function') {
        el.parentElement.removeChild(el);
      }
    },
  };
}
