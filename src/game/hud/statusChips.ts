/**
 * Read-only Swiss-brutalist Ailment & Survival Passive HUD Chips (`src/game/hud/statusChips.ts`).
 *
 * Renders two compact >= 12px WCAG-AA strips:
 *  1. Ailment chips (`BURN`, `POISON`, `SHOCK`): buildup %, active stacks (`×1..×3`),
 *     remaining seconds, and `IMMUNE` badge, hiding inactive zero-buildup ailments cleanly.
 *  2. Survival Passive chips (all 8 passives from `PASSIVE_DEFS`): unlocked short codes
 *     (`CAP`, `CAR`, `SIP`, `GND`, `EVD`, `ADR`, `STM`, `BLK`), active highlight,
 *     stack/shield readouts (`SHD`, `OVR`), and cooldown countdowns.
 *
 * Strictly read-only: never imports `three` or ECS modules and never mutates input state.
 */
import {
  AILMENT_DEFS,
  AILMENT_IDS,
  type AilmentId,
  type AilmentSnapshotEntry,
  type AilmentState,
  type AilmentsSnapshot,
} from '../../sim/systems/ailments';
import {
  PASSIVE_DEFS,
  type PassiveSkillsState,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../../sim/systems/survivalPassives';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import type { Sector2HazardHudState } from './state';

const STEPS_PER_SECOND = 60;

export const AILMENT_CHIP_ORDER: readonly AilmentId[] = AILMENT_IDS;

export const AILMENT_CHIP_LABELS: Readonly<Record<AilmentId, string>> = Object.freeze({
  burn: 'BURN',
  poison: 'POISON',
  shock: 'SHOCK',
});

export const PASSIVE_CHIP_ORDER: readonly SurvivalPassiveId[] = SURVIVAL_PASSIVE_IDS;

export type StatusAilmentsInput = AilmentsSnapshot | AilmentState | null | undefined;
export type StatusPassivesInput = PassiveSkillsState | null | undefined;

export interface StatusChipsOptions {
  readonly visible?: boolean;
}

export interface StatusChips {
  readonly el: HTMLElement;
  update(
    ailments: StatusAilmentsInput,
    passives: StatusPassivesInput,
    sector2?: Sector2HazardHudState | null,
  ): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  dispose(): void;
}

interface AilmentChipRef {
  readonly root: HTMLElement;
  readonly glyph: HTMLElement;
  readonly code: HTMLElement;
  readonly stacks: HTMLElement;
  readonly buildup: HTMLElement;
  readonly timer: HTMLElement;
  readonly immune: HTMLElement;
  readonly barFill: HTMLElement;
}

interface PassiveChipRef {
  readonly root: HTMLElement;
  readonly glyph: HTMLElement;
  readonly code: HTMLElement;
  readonly detail: HTMLElement;
  readonly cooldown: HTMLElement;
}

const AILMENT_ACCENT_COLOR: Readonly<Record<AilmentId, string>> = Object.freeze({
  burn: '#ffb347',
  poison: '#a3e635',
  shock: '#18e0d0',
});

const PASSIVE_ACCENT_COLOR: Readonly<Record<SurvivalPassiveId, string>> = Object.freeze({
  emergency_capacitor: '#18e0d0',
  reactive_carapace: '#ffb347',
  kinetic_siphon: '#a3e635',
  thermal_grounding: '#7dd3fc',
  evade_phase: '#18e0d0',
  adrenaline_surge: '#ffb347',
  auto_stim_injector: '#a3e635',
  reinforced_bulkhead: '#7dd3fc',
});

function safeNonNeg(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatSeconds(steps: number): string {
  const cleanSteps = safeNonNeg(steps);
  if (cleanSteps <= 0) return '0.0s';
  const tenths = Math.ceil((cleanSteps * 10) / STEPS_PER_SECOND - 1e-9);
  return `${(Math.max(1, tenths) / 10).toFixed(1)}s`;
}

function formatAmount(value: number): string {
  const clean = Math.round(safeNonNeg(value) * 10) / 10;
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}

function readAilmentThreshold(entry: AilmentSnapshotEntry | AilmentState[AilmentId], id: AilmentId): number {
  if (
    'threshold' in entry &&
    typeof entry.threshold === 'number' &&
    Number.isFinite(entry.threshold) &&
    entry.threshold > 0
  ) {
    return entry.threshold;
  }
  return AILMENT_DEFS[id].threshold;
}

function applyRootChrome(el: HTMLElement): void {
  setStyle(el, 'display', 'flex');
  setStyle(el, 'flex-direction', 'column');
  setStyle(el, 'gap', '6px');
  setStyle(el, 'pointer-events', 'none');
  setStyle(el, 'user-select', 'none');
  setStyle(el, 'border-radius', '0');
  setStyle(el, 'font-family', 'var(--font-mono, "IBM Plex Mono", ui-monospace, monospace)');
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'line-height', '1.25');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
}

function applyStripChrome(el: HTMLElement): void {
  setStyle(el, 'display', 'flex');
  setStyle(el, 'flex-wrap', 'wrap');
  setStyle(el, 'align-items', 'center');
  setStyle(el, 'gap', '6px');
  setStyle(el, 'border-radius', '0');
}

function applyChipChrome(el: HTMLElement): void {
  setStyle(el, 'position', 'relative');
  setStyle(el, 'display', 'inline-flex');
  setStyle(el, 'align-items', 'center');
  setStyle(el, 'gap', '5px');
  setStyle(el, 'padding', '4px 8px');
  setStyle(el, 'background', '#0a0a0c');
  setStyle(el, 'border', '1px solid #4a4e58');
  setStyle(el, 'border-radius', '0');
  setStyle(el, 'color', '#f5f5f7');
  setStyle(el, 'font-family', 'var(--font-mono, "IBM Plex Mono", ui-monospace, monospace)');
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'font-weight', '700');
  setStyle(el, 'line-height', '1.2');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
  setStyle(el, 'letter-spacing', '0.06em');
}

function applyInlineTextStyle(el: HTMLElement, color = '#f5f5f7'): void {
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'line-height', '1.2');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
  setStyle(el, 'color', color);
}

/** Creates a read-only Ailment & Survival Passive HUD Chips component. */
export function createStatusChips(options?: StatusChipsOptions): StatusChips {
  let visible = options?.visible ?? true;
  let disposed = false;

  const ailmentsRow = h('div', {
    class: 'status-strip status-strip-ailments',
    role: 'list',
    'aria-label': 'Player status ailments',
    'data-testid': 'status-ailments',
    'data-empty': 'true',
  });
  applyStripChrome(ailmentsRow);
  setHidden(ailmentsRow, true);

  const ailmentRefs = {} as Record<AilmentId, AilmentChipRef>;
  for (const id of AILMENT_CHIP_ORDER) {
    const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '○' });
    applyInlineTextStyle(glyph);

    const code = h('span', {
      class: 'status-chip-code',
      'data-testid': `ailment-chip-${id}-code`,
      text: AILMENT_CHIP_LABELS[id],
    });
    applyInlineTextStyle(code);

    const stacks = h('span', {
      class: 'status-chip-stacks',
      'data-testid': `ailment-chip-${id}-stacks`,
      text: '',
    });
    applyInlineTextStyle(stacks);
    setHidden(stacks, true);

    const buildup = h('span', {
      class: 'status-chip-buildup',
      'data-testid': `ailment-chip-${id}-buildup`,
      text: '',
    });
    applyInlineTextStyle(buildup, '#d6d8df');
    setHidden(buildup, true);

    const timer = h('span', {
      class: 'status-chip-timer',
      'data-testid': `ailment-chip-${id}-timer`,
      text: '',
    });
    applyInlineTextStyle(timer, '#f5f5f7');
    setHidden(timer, true);

    const immune = h('span', {
      class: 'status-chip-badge',
      'data-testid': `ailment-chip-${id}-immune`,
      text: 'IMMUNE',
    });
    applyInlineTextStyle(immune, '#0a0a0c');
    setStyle(immune, 'background', '#d6d8df');
    setStyle(immune, 'padding', '1px 4px');
    setStyle(immune, 'border-radius', '0');
    setStyle(immune, 'font-weight', '700');
    setHidden(immune, true);

    const barFill = h('div', {
      class: 'status-chip-bar-fill',
      'data-testid': `ailment-chip-${id}-bar`,
    });
    setStyle(barFill, 'height', '100%');
    setStyle(barFill, 'width', '0%');
    setStyle(barFill, 'background', AILMENT_ACCENT_COLOR[id]);
    setStyle(barFill, 'border-radius', '0');

    const barTrack = h('div', { class: 'status-chip-bar', 'aria-hidden': 'true' }, barFill);
    setStyle(barTrack, 'position', 'absolute');
    setStyle(barTrack, 'left', '0');
    setStyle(barTrack, 'right', '0');
    setStyle(barTrack, 'bottom', '0');
    setStyle(barTrack, 'height', '2px');
    setStyle(barTrack, 'background', '#262830');
    setStyle(barTrack, 'border-radius', '0');

    const chipEl = h(
      'div',
      {
        class: `status-chip status-chip-ailment status-chip-${id}`,
        role: 'listitem',
        'data-testid': `ailment-chip-${id}`,
        'data-ailment': id,
        'data-active': 'false',
        'data-immune': 'false',
        'data-stacks': '0',
        'data-buildup-pct': '0',
        'data-visible': 'false',
      },
      glyph,
      code,
      stacks,
      buildup,
      timer,
      immune,
      barTrack,
    );
    applyChipChrome(chipEl);
    setHidden(chipEl, true);

    ailmentRefs[id] = { root: chipEl, glyph, code, stacks, buildup, timer, immune, barFill };
    ailmentsRow.append(chipEl);
  }

  const passivesRow = h('div', {
    class: 'status-strip status-strip-passives',
    role: 'list',
    'aria-label': 'Survival passives',
    'data-testid': 'status-passives',
    'data-empty': 'true',
  });
  applyStripChrome(passivesRow);
  setHidden(passivesRow, true);

  const passiveRefs = {} as Record<SurvivalPassiveId, PassiveChipRef>;
  for (const id of PASSIVE_CHIP_ORDER) {
    const def = PASSIVE_DEFS[id];
    const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '○' });
    applyInlineTextStyle(glyph);

    const code = h('span', {
      class: 'status-chip-code',
      'data-testid': `passive-chip-${id}-code`,
      text: def.code,
    });
    applyInlineTextStyle(code);

    const detail = h('span', {
      class: 'status-chip-detail',
      'data-testid': `passive-chip-${id}-detail`,
      text: '',
    });
    applyInlineTextStyle(detail);
    setHidden(detail, true);

    const cooldown = h('span', {
      class: 'status-chip-cooldown',
      'data-testid': `passive-chip-${id}-cooldown`,
      text: '',
    });
    applyInlineTextStyle(cooldown, '#c8c8d2');
    setHidden(cooldown, true);

    const chipEl = h(
      'div',
      {
        class: `status-chip status-chip-passive status-chip-${id}`,
        role: 'listitem',
        title: def.name,
        'aria-label': def.name,
        'data-testid': `passive-chip-${id}`,
        'data-passive': id,
        'data-code': def.code,
        'data-unlocked': 'false',
        'data-active': 'false',
        'data-cooldown': 'false',
        'data-cooldown-steps': '0',
      },
      glyph,
      code,
      detail,
      cooldown,
    );
    applyChipChrome(chipEl);
    setHidden(chipEl, true);

    passiveRefs[id] = { root: chipEl, glyph, code, detail, cooldown };
    passivesRow.append(chipEl);
  }

  const sector2Row = h('div', {
    class: 'status-strip status-strip-sector2',
    role: 'list',
    'aria-label': 'Foundry zone hazards',
    'data-testid': 'status-sector2',
    'data-empty': 'true',
  });
  applyStripChrome(sector2Row);
  setHidden(sector2Row, true);

  const makeSector2Chip = (testid: string, defaultCode: string) => {
    const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '◆' });
    applyInlineTextStyle(glyph);
    const code = h('span', {
      class: 'status-chip-code',
      'data-testid': `${testid}-code`,
      text: defaultCode,
    });
    applyInlineTextStyle(code);
    const detail = h('span', {
      class: 'status-chip-detail',
      'data-testid': `${testid}-detail`,
      text: '',
    });
    applyInlineTextStyle(detail, '#d6d8df');
    const root = h(
      'div',
      {
        class: `status-chip status-chip-sector2 ${testid}`,
        role: 'listitem',
        'data-testid': testid,
        'data-visible': 'false',
      },
      glyph,
      code,
      detail,
    );
    applyChipChrome(root);
    setHidden(root, true);
    sector2Row.append(root);
    return { root, glyph, code, detail };
  };

  const surgeChip = makeSector2Chip('sector2-chip-surge', 'SURGE');
  const viscosityChip = makeSector2Chip('sector2-chip-viscosity', 'TRACTION');
  const landmarkChip = makeSector2Chip('sector2-chip-landmark', 'BAFFLE');

  const el = h(
    'section',
    {
      class: 'status-chips',
      role: 'region',
      'aria-label': 'Player ailments and survival passives',
      'aria-live': 'polite',
      'data-testid': 'status-chips',
      'data-visible': visible ? 'true' : 'false',
      hidden: !visible,
    },
    ailmentsRow,
    passivesRow,
    sector2Row,
  );
  applyRootChrome(el);
  setHidden(el, !visible);

  const updateAilments = (ailments: StatusAilmentsInput): boolean => {
    let anyVisible = false;
    let anyActiveOrBuildup = false;

    for (const id of AILMENT_CHIP_ORDER) {
      const ref = ailmentRefs[id];
      const slot = ailments?.[id];

      const active = Boolean(slot?.active);
      const buildupVal = safeNonNeg(slot?.buildup);
      const threshold = slot ? readAilmentThreshold(slot, id) : AILMENT_DEFS[id].threshold;
      const buildupPct = clampPct((buildupVal / threshold) * 100);
      const stacksVal = active
        ? Math.min(AILMENT_DEFS[id].maxStacks, Math.floor(safeNonNeg(slot?.stacks)))
        : 0;
      const remainingSteps = active ? Math.floor(safeNonNeg(slot?.remainingSteps)) : 0;
      const immunitySteps = Math.floor(safeNonNeg(slot?.immunitySteps));
      const isImmune = immunitySteps > 0;
      const show = active || buildupVal > 0 || isImmune;

      if (show) anyVisible = true;
      if (active || buildupVal > 0) anyActiveOrBuildup = true;

      setHidden(ref.root, !show);
      toggleClass(ref.root, 'is-active', active);
      toggleClass(ref.root, 'is-immune', isImmune);
      toggleClass(ref.root, 'is-buildup', !active && buildupVal > 0);
      setAttr(ref.root, 'data-visible', show ? 'true' : 'false');
      setAttr(ref.root, 'data-active', active ? 'true' : 'false');
      setAttr(ref.root, 'data-immune', isImmune ? 'true' : 'false');
      setAttr(ref.root, 'data-stacks', String(stacksVal));
      setAttr(ref.root, 'data-buildup-pct', String(buildupPct));
      setAttr(ref.root, 'data-remaining-steps', String(remainingSteps));
      setAttr(ref.root, 'data-immunity-steps', String(immunitySteps));

      const accent = AILMENT_ACCENT_COLOR[id];

      if (active) {
        setText(ref.glyph, '●');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', accent);
        setStyle(ref.root, 'border-color', accent);
        setStyle(ref.root, 'background', '#121318');
      } else if (isImmune) {
        setText(ref.glyph, '◇');
        setStyle(ref.glyph, 'color', '#d6d8df');
        setStyle(ref.code, 'color', '#f5f5f7');
        setStyle(ref.root, 'border-color', '#8c909c');
        setStyle(ref.root, 'background', '#0a0a0c');
      } else if (buildupVal > 0) {
        setText(ref.glyph, '◐');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', '#f5f5f7');
        setStyle(ref.root, 'border-color', '#5a5e6b');
        setStyle(ref.root, 'background', '#0a0a0c');
      } else {
        setText(ref.glyph, '○');
        setStyle(ref.glyph, 'color', '#b4b4be');
        setStyle(ref.code, 'color', '#d6d8df');
        setStyle(ref.root, 'border-color', '#4a4e58');
        setStyle(ref.root, 'background', '#0a0a0c');
      }

      if (active && stacksVal > 0) {
        setText(ref.stacks, `×${stacksVal}`);
        setStyle(ref.stacks, 'color', accent);
        setHidden(ref.stacks, false);
      } else {
        setText(ref.stacks, '');
        setHidden(ref.stacks, true);
      }

      if (buildupVal > 0) {
        setText(ref.buildup, `${buildupPct}%`);
        setHidden(ref.buildup, false);
      } else {
        setText(ref.buildup, '');
        setHidden(ref.buildup, true);
      }

      if (active && remainingSteps > 0) {
        setText(ref.timer, formatSeconds(remainingSteps));
        setHidden(ref.timer, false);
      } else if (!active && isImmune) {
        setText(ref.timer, formatSeconds(immunitySteps));
        setHidden(ref.timer, false);
      } else {
        setText(ref.timer, '');
        setHidden(ref.timer, true);
      }

      setHidden(ref.immune, !isImmune);

      let barPct = 0;
      let barColor = accent;
      if (buildupVal > 0 && !active) {
        barPct = buildupPct;
      } else if (active) {
        barPct = clampPct((remainingSteps / AILMENT_DEFS[id].durationSteps) * 100);
      } else if (isImmune) {
        barPct = clampPct((immunitySteps / AILMENT_DEFS[id].immunitySteps) * 100);
        barColor = '#d6d8df';
      }
      setStyle(ref.barFill, 'width', `${barPct}%`);
      setStyle(ref.barFill, 'background', barColor);
    }

    setHidden(ailmentsRow, !anyVisible);
    setAttr(ailmentsRow, 'data-empty', anyVisible ? 'false' : 'true');
    return anyActiveOrBuildup;
  };

  const updatePassives = (passives: StatusPassivesInput, anyAilmentPressure: boolean): void => {
    let anyUnlocked = false;
    const hasSiphon = Boolean(passives?.unlocked?.kinetic_siphon);
    const capShield = safeNonNeg(passives?.capacitorShield);
    const overShield = safeNonNeg(passives?.overShield);
    const carapaceStacks = Math.floor(safeNonNeg(passives?.carapaceStacks));
    const evadeSteps = Math.floor(safeNonNeg(passives?.evadePhaseSteps));
    const evadeDeflect = Boolean(passives?.evadeDeflectReady);
    const adrenalineActive = Boolean(passives?.adrenalineActive);

    for (const id of PASSIVE_CHIP_ORDER) {
      const ref = passiveRefs[id];
      const unlocked = Boolean(passives?.unlocked?.[id]);
      const cdSteps = unlocked ? Math.floor(safeNonNeg(passives?.cooldowns?.[id])) : 0;
      const onCooldown = cdSteps > 0;

      if (unlocked) anyUnlocked = true;

      let active = false;
      let detailText = '';

      if (unlocked) {
        switch (id) {
          case 'emergency_capacitor':
            if (capShield > 0 && (!hasSiphon || onCooldown)) {
              active = true;
              detailText = `SHD ${formatAmount(capShield)}`;
            }
            break;
          case 'reactive_carapace':
            if (carapaceStacks > 0) {
              active = true;
              detailText = `×${carapaceStacks}`;
            }
            break;
          case 'kinetic_siphon':
            if (capShield > 0) {
              active = true;
              detailText = `SHD ${formatAmount(capShield)}`;
            }
            break;
          case 'thermal_grounding':
            if (anyAilmentPressure) {
              active = true;
              detailText = '-30%';
            }
            break;
          case 'evade_phase':
            if (evadeSteps > 0) {
              active = true;
              detailText = evadeDeflect ? `DEF ${formatSeconds(evadeSteps)}` : formatSeconds(evadeSteps);
            }
            break;
          case 'adrenaline_surge':
            if (adrenalineActive) {
              active = true;
              detailText = '+25%';
            }
            break;
          case 'auto_stim_injector':
            active = false;
            break;
          case 'reinforced_bulkhead':
            if (overShield > 0) {
              active = true;
              detailText = `OVR ${formatAmount(overShield)}`;
            }
            break;
        }
      }

      setHidden(ref.root, !unlocked);
      toggleClass(ref.root, 'is-active', active);
      toggleClass(ref.root, 'is-cooldown', onCooldown);
      setAttr(ref.root, 'data-unlocked', unlocked ? 'true' : 'false');
      setAttr(ref.root, 'data-active', active ? 'true' : 'false');
      setAttr(ref.root, 'data-cooldown', onCooldown ? 'true' : 'false');
      setAttr(ref.root, 'data-cooldown-steps', String(cdSteps));

      const accent = PASSIVE_ACCENT_COLOR[id];
      if (active) {
        setText(ref.glyph, '●');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', accent);
        setStyle(ref.detail, 'color', '#f5f5f7');
        setStyle(ref.root, 'border-color', accent);
        setStyle(ref.root, 'background', '#12151c');
      } else if (onCooldown) {
        setText(ref.glyph, '◷');
        setStyle(ref.glyph, 'color', '#c8c8d2');
        setStyle(ref.code, 'color', '#c8c8d2');
        setStyle(ref.root, 'border-color', '#4a4e58');
        setStyle(ref.root, 'background', '#0a0a0c');
      } else {
        setText(ref.glyph, '○');
        setStyle(ref.glyph, 'color', '#d6d8df');
        setStyle(ref.code, 'color', '#f5f5f7');
        setStyle(ref.root, 'border-color', '#5a5e6b');
        setStyle(ref.root, 'background', '#0a0a0c');
      }

      if (detailText.length > 0) {
        setText(ref.detail, detailText);
        setHidden(ref.detail, false);
      } else {
        setText(ref.detail, '');
        setHidden(ref.detail, true);
      }

      if (onCooldown) {
        setText(ref.cooldown, `CD ${formatSeconds(cdSteps)}`);
        setHidden(ref.cooldown, false);
      } else {
        setText(ref.cooldown, '');
        setHidden(ref.cooldown, true);
      }
    }

    setHidden(passivesRow, !anyUnlocked);
    setAttr(passivesRow, 'data-empty', anyUnlocked ? 'false' : 'true');
  };

  const updateSector2 = (sector2: Sector2HazardHudState | null | undefined): void => {
    const active = Boolean(sector2 && sector2.zoneId !== 'hub_foundry');
    if (!active || !sector2) {
      setHidden(sector2Row, true);
      setAttr(sector2Row, 'data-empty', 'true');
      setHidden(surgeChip.root, true);
      setHidden(viscosityChip.root, true);
      setHidden(landmarkChip.root, true);
      return;
    }

    let anyShown = false;

    const showSurge = sector2.zoneId === 'ferrofluid_forge' || sector2.ferrofluidSurgePhase !== 'ebb';
    setHidden(surgeChip.root, !showSurge);
    setAttr(surgeChip.root, 'data-visible', showSurge ? 'true' : 'false');
    if (showSurge) {
      anyShown = true;
      const phaseLabel =
        sector2.ferrofluidSurgePhase === 'high_surge'
          ? 'HIGH SURGE'
          : sector2.ferrofluidSurgePhase === 'rising'
            ? 'SURGE RISING'
            : sector2.ferrofluidSurgePhase === 'receding'
              ? 'SURGE RECEDING'
              : 'SURGE EBB';
      const surgePct = clampPct(
        (Number.isFinite(sector2.ferrofluidSurgeLevel) ? sector2.ferrofluidSurgeLevel : 0) * 100,
      );
      const accent = sector2.ferrofluidSurgePhase === 'high_surge' ? '#ffb347' : '#18e0d0';
      setText(surgeChip.code, phaseLabel);
      setText(surgeChip.detail, `${surgePct}%`);
      setStyle(surgeChip.glyph, 'color', accent);
      setStyle(surgeChip.code, 'color', accent);
      setStyle(surgeChip.root, 'border-color', accent);
      setAttr(surgeChip.root, 'data-phase', sector2.ferrofluidSurgePhase);
      setAttr(surgeChip.root, 'data-surge-pct', String(surgePct));
    }

    const speedMult = Number.isFinite(sector2.speedMultiplier) ? Math.max(0, sector2.speedMultiplier) : 1;
    const speedPct = clampPct(speedMult * 100);
    const slowed = speedPct < 100;
    anyShown = true;
    setHidden(viscosityChip.root, false);
    setAttr(viscosityChip.root, 'data-visible', 'true');
    setAttr(viscosityChip.root, 'data-speed-pct', String(speedPct));
    setText(viscosityChip.code, slowed ? 'VISCOSITY' : 'TRACTION');
    setText(viscosityChip.detail, slowed ? `${speedPct}% SPD` : '100% SPD');
    const viscAccent = slowed ? '#ffb347' : '#d6d8df';
    setStyle(viscosityChip.glyph, 'color', viscAccent);
    setStyle(viscosityChip.code, 'color', slowed ? '#ffb347' : '#f5f5f7');
    setStyle(viscosityChip.root, 'border-color', slowed ? '#ffb347' : '#4a4e58');

    const resonancePct = clampPct(
      (Number.isFinite(sector2.resonanceIntensity) ? sector2.resonanceIntensity : 0) * 100,
    );
    const showLandmark = sector2.inLandmarkShield || resonancePct > 5;
    setHidden(landmarkChip.root, !showLandmark);
    setAttr(landmarkChip.root, 'data-visible', showLandmark ? 'true' : 'false');
    if (showLandmark) {
      anyShown = true;
      if (sector2.inLandmarkShield) {
        const shieldPct = clampPct(
          (Number.isFinite(sector2.landmarkShieldPct) ? sector2.landmarkShieldPct : 0) * 100,
        );
        setText(landmarkChip.code, 'BAFFLE');
        setText(landmarkChip.detail, `-${shieldPct}% HEAT`);
        setStyle(landmarkChip.glyph, 'color', '#7dd3fc');
        setStyle(landmarkChip.code, 'color', '#7dd3fc');
        setStyle(landmarkChip.root, 'border-color', '#7dd3fc');
      } else {
        setText(landmarkChip.code, 'RESONANCE');
        setText(landmarkChip.detail, `${resonancePct}%`);
        setStyle(landmarkChip.glyph, 'color', '#ffb347');
        setStyle(landmarkChip.code, 'color', '#ffb347');
        setStyle(landmarkChip.root, 'border-color', '#ffb347');
      }
    }

    setHidden(sector2Row, !anyShown);
    setAttr(sector2Row, 'data-empty', anyShown ? 'false' : 'true');
  };

  return {
    el,
    update(
      ailments: StatusAilmentsInput,
      passives: StatusPassivesInput,
      sector2?: Sector2HazardHudState | null,
    ) {
      if (disposed) return;
      const anyPressure = updateAilments(ailments);
      updatePassives(passives, anyPressure);
      updateSector2(sector2);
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
