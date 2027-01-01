/** Only effects currently acting on the player occupy the lower left corner. */

import {
  AILMENT_IDS,
  type AilmentId,
  PASSIVE_DEFS,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../../sim/systems';
import { afflictionMotion } from './afflictionMotion';
import { h, setAttr, setHidden, setStyle } from './dom';
import * as vitals from './vitalReadouts';

export const AILMENT_CHIP_ORDER: readonly AilmentId[] = AILMENT_IDS;

export const AILMENT_CHIP_LABELS: Readonly<Record<AilmentId, string>> = Object.freeze({
  burn: 'BURN',
  poison: 'POISON',
  shock: 'SHOCK',
});

export const PASSIVE_CHIP_ORDER: readonly SurvivalPassiveId[] = SURVIVAL_PASSIVE_IDS;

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

/* Layout lives in hud.css: an inline `display` would beat the `[hidden]` rule and draw every chip. */
export function applyRootChrome(el: HTMLElement): void {
  setStyle(el, 'border-radius', '0');
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'line-height', '1.25');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
}

function applyInlineTextStyle(el: HTMLElement, color = 'var(--ui-ink)'): void {
  setStyle(el, 'font-size', '12px');
  setStyle(el, 'line-height', '1.2');
  setStyle(el, 'font-variant-numeric', 'tabular-nums');
  setStyle(el, 'color', color);
}

export function createStatusRows() {
  const ailmentsRow = h('div', {
    class: 'status-strip status-strip-ailments',
    role: 'list',
    'aria-label': 'Player status ailments',
    'data-testid': 'status-ailments',
    'data-empty': 'true',
  });
  setHidden(ailmentsRow, true);

  const motion = afflictionMotion(ailmentsRow);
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
    applyInlineTextStyle(buildup, 'var(--ui-ink-soft)');
    setHidden(buildup, true);

    const timer = h('span', {
      class: 'status-chip-timer',
      'data-testid': `ailment-chip-${id}-timer`,
      text: '',
    });
    applyInlineTextStyle(timer, 'var(--ui-ink)');
    setAttr(timer, 'aria-hidden', 'true');
    setHidden(timer, true);

    const immune = h('span', {
      class: 'status-chip-badge',
      'data-testid': `ailment-chip-${id}-immune`,
      text: 'IMMUNE',
    });
    applyInlineTextStyle(immune, 'var(--ui-on-accent)');
    setStyle(immune, 'background', 'var(--ui-ink-soft)');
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
    setStyle(barFill, 'background', vitals.AILMENT_ACCENT_COLOR[id]);
    setStyle(barFill, 'border-radius', '0');

    const barTrack = h('div', { class: 'status-chip-bar', 'aria-hidden': 'true' }, barFill);
    setStyle(barTrack, 'position', 'absolute');
    setStyle(barTrack, 'left', '0');
    setStyle(barTrack, 'right', '0');
    setStyle(barTrack, 'bottom', '0');
    setStyle(barTrack, 'height', '2px');
    setStyle(barTrack, 'background', 'var(--ui-border-faint)');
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
    setHidden(chipEl, true);

    ailmentRefs[id] = { root: chipEl, glyph, code, stacks, buildup, timer, immune, barFill };
    ailmentsRow.append(chipEl);
  }

  const armorChip = vitals.createArmorChip();
  ailmentsRow.append(armorChip.el);

  const passivesRow = h('div', {
    class: 'status-strip status-strip-passives',
    role: 'list',
    'aria-label': 'Survival passives',
    'data-testid': 'status-passives',
    'data-empty': 'true',
  });
  setHidden(passivesRow, true);

  const passiveRefs = {} as Record<SurvivalPassiveId, PassiveChipRef>;
  for (const id of PASSIVE_CHIP_ORDER) {
    const def = PASSIVE_DEFS[id];
    const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '○' });
    applyInlineTextStyle(glyph);

    const code = h('span', {
      class: 'status-chip-code',
      'data-testid': `passive-chip-${id}-code`,
      text: def.name,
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
    applyInlineTextStyle(cooldown, 'var(--ui-ink-soft)');
    setAttr(cooldown, 'aria-hidden', 'true');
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
    applyInlineTextStyle(detail, 'var(--ui-ink-soft)');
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
    setStyle(root, 'background', 'var(--ui-surface-elevated)');
    setHidden(root, true);
    sector2Row.append(root);
    return { root, glyph, code, detail };
  };

  const surgeChip = makeSector2Chip('sector2-chip-surge', 'SURGE');
  const viscosityChip = makeSector2Chip('sector2-chip-viscosity', 'TRACTION');
  const landmarkChip = makeSector2Chip('sector2-chip-landmark', 'BAFFLE');
  const sector2Chips = [surgeChip, viscosityChip, landmarkChip] as const;
  return {
    ailmentsRow,
    motion,
    ailmentRefs,
    armorChip,
    passivesRow,
    passiveRefs,
    sector2Row,
    surgeChip,
    viscosityChip,
    landmarkChip,
    sector2Chips,
  };
}
