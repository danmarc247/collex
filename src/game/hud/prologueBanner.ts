/**
 * Live Prologue Onboarding Tutorial HUD Banner (`src/game/hud/prologueBanner.ts`).
 *
 * Displays a minimal, high-contrast onboarding objective card ONLY while
 * `prologue.active && !prologue.prologueCompleted` and outside `?test=1`.
 */
import { isTestModeSearch } from '../../engine/reducedMotion';
import {
  isOnPrologueRoute,
  PROLOGUE_DASH_REQUIRED_COUNT,
  PROLOGUE_MOVE_THRESHOLD_METERS,
  PROLOGUE_TARGET_HOSTILES,
} from '../../sim/systems';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import { type KeyHints, keyHints, moveKeys } from './keyHints';
import type { Part } from './part';
import type { HudState, PrologueBannerState } from './state';
import { STR } from './strings';
import { SILENT_REVEAL } from './wordReveal';

export type { PrologueBannerState };

export type PrologueBannerHudState = HudState & {
  readonly prologue?: PrologueBannerState | null;
};

export interface PrologueBannerPart extends Part {
  update(s: PrologueBannerHudState): void;
  dispose(): void;
}

const TOTAL_PROLOGUE_STEPS = 4;

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

interface BannerView {
  readonly stepLabel: string;
  readonly headline: string;
  readonly progressPct: number;
}

function resolveBannerView(prologue: PrologueBannerState, keys: KeyHints): BannerView {
  switch (prologue.step) {
    case 'move': {
      const ratio = clamp01((prologue.distanceMovedMeters ?? 0) / PROLOGUE_MOVE_THRESHOLD_METERS);
      return {
        stepLabel: STR.prologue.stepLabel(1, TOTAL_PROLOGUE_STEPS),
        headline: STR.prologue.moveHeadline(moveKeys(keys)),
        progressPct: Math.round(ratio * 25),
      };
    }
    case 'dash': {
      const ratio = clamp01((prologue.dashesTriggered ?? 0) / PROLOGUE_DASH_REQUIRED_COUNT);
      return {
        stepLabel: STR.prologue.stepLabel(2, TOTAL_PROLOGUE_STEPS),
        headline: STR.prologue.dashHeadline(keys.of('dodge')),
        progressPct: 25 + Math.round(ratio * 25),
      };
    }
    case 'combat': {
      const defeated = Math.max(0, Math.min(PROLOGUE_TARGET_HOSTILES, Math.floor(prologue.hostilesDefeated)));
      const ratio = clamp01(defeated / PROLOGUE_TARGET_HOSTILES);
      return {
        stepLabel: STR.prologue.stepLabel(3, TOTAL_PROLOGUE_STEPS),
        headline: STR.prologue.combatHeadline(defeated, PROLOGUE_TARGET_HOSTILES),
        progressPct: 50 + Math.round(ratio * 25),
      };
    }
    case 'pickup_and_equip': {
      const bonus = prologue.sampleItemEquipped ? 25 : prologue.sampleItemPickedUp ? 12 : 0;
      return {
        stepLabel: STR.prologue.stepLabel(4, TOTAL_PROLOGUE_STEPS),
        headline: prologue.sampleItemPickedUp
          ? STR.prologue.equipHeadline(keys.of('inventory'))
          : STR.prologue.gearHeadline(keys.of('interact', 'KeyE')),
        progressPct: 75 + bonus,
      };
    }
    case 'enter_hub':
      return {
        stepLabel: STR.prologue.finalLabel,
        headline: STR.prologue.enterHubHeadline(keys.of('interact', 'KeyE')),
        progressPct: 100,
      };
    case 'complete':
      return {
        stepLabel: STR.prologue.finalLabel,
        headline: STR.prologue.enterHubHeadline(keys.of('interact', 'KeyE')),
        progressPct: 100,
      };
  }
}

export function createPrologueBanner(onSkip?: () => void, reveal = SILENT_REVEAL): PrologueBannerPart {
  const el = h('section', {
    class: 'prologue-banner',
    'data-testid': 'prologue-banner',
    'data-active': 'false',
    role: 'status',
    'aria-live': 'polite',
    'aria-label': 'Prologue onboarding objective',
    hidden: true,
  });
  applyStyles(el, {
    display: 'none',
    flexDirection: 'column',
    gap: '8px',
    width: 'min(440px, 100%, calc(100vw - 32px))',
    marginTop: '14px',
    padding: '12px 18px',
    background: 'var(--ui-surface-panel)',
    border: '1px solid var(--ui-border-subtle)',
    borderLeft: '3px solid var(--ui-accent-primary)',
    color: 'var(--ui-ink)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    pointerEvents: 'auto',
    boxSizing: 'border-box',
  });

  const stepEl = h('span', {
    class: 'prologue-banner-step',
    'data-testid': 'prologue-step',
    text: STR.prologue.stepLabel(1, TOTAL_PROLOGUE_STEPS),
  });
  applyStyles(stepEl, {
    fontSize: '0.75rem',
    fontWeight: '600',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--ui-accent-primary)',
  });

  const skipBtn = h('button', {
    type: 'button',
    class: 'prologue-banner-skip',
    'data-testid': 'prologue-skip',
    'aria-label': 'Skip prologue tutorial',
    text: STR.prologue.skip,
  });
  applyStyles(skipBtn, {
    background: 'transparent',
    border: '1px solid var(--ui-border-subtle)',
    color: 'var(--ui-ink-soft)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.75rem',
    letterSpacing: '0.04em',
    whiteSpace: 'nowrap',
    padding: '2px 7px',
    cursor: 'pointer',
  });

  const handleSkipClick = () => {
    onSkip?.();
  };
  skipBtn.addEventListener('click', handleSkipClick);

  const headerRow = h('div', { class: 'prologue-banner-header' }, stepEl, skipBtn);
  applyStyles(headerRow, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
  });

  const headlineEl = h('div', {
    class: 'prologue-banner-headline',
    'data-testid': 'prologue-headline',
  });
  applyStyles(headlineEl, {
    fontSize: '0.875rem',
    fontWeight: '600',
    letterSpacing: '0.04em',
    color: 'var(--ui-ink)',
    lineHeight: '1.35',
  });

  const progressFill = h('div', {
    class: 'prologue-banner-progress-fill',
    'data-testid': 'prologue-progress-fill',
  });
  applyStyles(progressFill, {
    height: '100%',
    width: '0%',
    background: 'var(--ui-accent-primary)',
    transition: 'width 140ms ease-out',
  });

  const progressTrack = h(
    'div',
    {
      class: 'prologue-banner-progress-track',
      'data-testid': 'prologue-progress-track',
      role: 'progressbar',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuenow': 0,
    },
    progressFill,
  );
  applyStyles(progressTrack, {
    width: '100%',
    height: '4px',
    background: 'var(--ui-surface-raised)',
    overflow: 'hidden',
  });

  el.append(headerRow, headlineEl, progressTrack);
  setHidden(el, true);

  let disposed = false;
  let lastVisible: boolean | null = null;
  let lastPct = -1;
  /** The task on the card; its counter may change without the text appearing anew. */
  let task = '';

  return {
    el,
    update(s: PrologueBannerHudState) {
      if (disposed) return;
      const prologue = s.prologue ?? null;
      const visible =
        !isTestModeSearch() &&
        prologue !== null &&
        prologue.active === true &&
        prologue.prologueCompleted !== true &&
        prologue.step !== 'complete';

      if (visible !== lastVisible) {
        lastVisible = visible;
        setHidden(el, !visible);
        setStyle(el, 'display', visible ? 'flex' : 'none');
        setAttr(el, 'data-active', visible ? 'true' : 'false');
        if (!visible) {
          setAttr(el, 'data-step', null);
          task = '';
          lastPct = -1;
        }
      }
      if (!visible || !prologue) return;

      const view = resolveBannerView(prologue, keyHints(s.settings));
      const { step, placesReached = 3 } = prologue;
      const onRoute = isOnPrologueRoute({ step, placesReached });
      setAttr(el, 'data-step', step);
      setAttr(el, 'data-on-route', onRoute ? 'true' : 'false');
      setText(stepEl, view.stepLabel);
      setText(headlineEl, onRoute ? STR.prologue.routeHeadline : view.headline);
      const nextTask = `${step}|${onRoute}`;
      if (task !== nextTask) {
        task = nextTask;
        reveal.say(headlineEl);
      }
      if (view.progressPct !== lastPct) {
        lastPct = view.progressPct;
        progressTrack.setAttribute('aria-valuenow', String(view.progressPct));
        progressFill.style.setProperty('width', `${view.progressPct}%`);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      setHidden(el, true);
      setStyle(el, 'display', 'none');
      if (typeof skipBtn.removeEventListener === 'function') {
        skipBtn.removeEventListener('click', handleSkipClick);
      }
      if (typeof el.remove === 'function') {
        el.remove();
      }
    },
  };
}
