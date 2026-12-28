/**
 * Animated Zone & Hub Preload Overlay.
 *
 * Renders a pitch-black brutalist telemetry transit card matching the Outpost-04
 * boot loader (`introLoader.ts`) so zone/hub geometry generation and material
 * compilation never appear frozen. Yields animation frames so the browser paints
 * the overlay before heavy synchronous work runs.
 *
 * Zero-overhead no-op when `enabled === false` (e.g. `?test=1`).
 */
import { isReducedMotion } from '../../engine/reducedMotion';
import { createWordReveal, markZonePreloadVisible } from './wordReveal';

export interface ZonePreloadOverlay {
  show(destinationLabel: string, initialStatus?: string, reduceFlashing?: boolean): Promise<void>;
  setProgress(percent: number, status?: string): Promise<void>;
  finish(): void;
  dispose(): void;
}

const DEFAULT_INITIAL_PERCENT = 12;
const DEFAULT_INITIAL_STATUS = 'GENERATING SECTOR GEOMETRY';
const READY_STATUS = 'DEPLOYMENT READY';
const FADE_OUT_MS = 220;
const FRAME_FALLBACK_MS = 120;

const OVERLAY_CSS = `
@keyframes zone-preload-scanline {
  0% { transform: translateY(-100%); }
  100% { transform: translateY(100vh); }
}
@keyframes zone-preload-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.82); }
}
.zone-preload-overlay.is-fading {
  opacity: 0 !important;
  pointer-events: none !important;
}
.zone-preload-scanline {
  animation: zone-preload-scanline 2.4s linear infinite;
}
.zone-preload-pulse {
  animation: zone-preload-pulse 1.1s ease-in-out infinite;
}
.zone-preload-overlay[data-reduce-flashing="true"] .zone-preload-scanline {
  display: none;
}
.zone-preload-overlay[data-reduce-flashing="true"] .zone-preload-pulse {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .zone-preload-overlay,
  .zone-preload-fill {
    transition: none !important;
  }
  .zone-preload-scanline,
  .zone-preload-pulse {
    animation: none !important;
  }
}
`;

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

function clampPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.max(0, Math.min(100, Math.round(percent)));
}

function formatPercent(percent: number): string {
  return `${String(clampPercent(percent)).padStart(3, '0')}%`;
}

const NOOP_OVERLAY: ZonePreloadOverlay = {
  show() {
    return Promise.resolve();
  },
  setProgress() {
    return Promise.resolve();
  },
  finish() {},
  dispose() {},
};

export function createZonePreloadOverlay(enabled: boolean, tone: () => void = () => {}): ZonePreloadOverlay {
  if (!enabled || typeof document === 'undefined') {
    return NOOP_OVERLAY;
  }

  const reveal = createWordReveal(tone);
  const visibilityToken = {};
  let disposed = false;
  let root: HTMLDivElement | null = null;
  let styleEl: HTMLStyleElement | null = null;
  let destinationEl: HTMLHeadingElement | null = null;
  let percentEl: HTMLSpanElement | null = null;
  let barFillEl: HTMLDivElement | null = null;
  let statusEl: HTMLSpanElement | null = null;
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;
  const activeFrameCleanups = new Set<() => void>();

  function clearFadeTimer(): void {
    if (fadeTimer !== null) {
      clearTimeout(fadeTimer);
      fadeTimer = null;
    }
  }

  function waitOneFrame(): Promise<void> {
    if (disposed) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let settled = false;
      let rafId = 0;
      let timerId: ReturnType<typeof setTimeout> | null = null;

      const finishWait = () => {
        if (settled) return;
        settled = true;
        activeFrameCleanups.delete(cancelWait);
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        resolve();
      };

      const cancelWait = () => {
        if (settled) return;
        if (rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        finishWait();
      };

      activeFrameCleanups.add(cancelWait);

      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          finishWait();
        });
        timerId = setTimeout(() => {
          timerId = null;
          if (rafId && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          finishWait();
        }, FRAME_FALLBACK_MS);
      } else {
        timerId = setTimeout(() => {
          timerId = null;
          finishWait();
        }, 0);
      }
    });
  }

  async function waitFrames(count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      if (disposed) return;
      await waitOneFrame();
    }
  }

  function ensureMounted(): void {
    if (disposed || root) return;

    styleEl = document.createElement('style');
    styleEl.setAttribute('data-zone-preload-style', 'true');
    styleEl.textContent = OVERLAY_CSS;
    const styleParent = document.head ?? document.body;
    styleParent?.append(styleEl);

    root = document.createElement('div');
    root.className = 'zone-preload-overlay';
    root.setAttribute('data-testid', 'zone-preload-overlay');
    root.setAttribute('data-state', 'visible');
    root.setAttribute('role', 'progressbar');
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', '100');
    root.setAttribute('aria-valuenow', String(DEFAULT_INITIAL_PERCENT));
    root.setAttribute('aria-live', 'polite');
    root.setAttribute('aria-label', 'Zone transit loading');
    applyStyles(root, {
      position: 'fixed',
      inset: '0',
      zIndex: '9500',
      background: 'var(--ui-surface-base)',
      color: 'var(--ui-ink)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      opacity: '1',
      pointerEvents: 'auto',
      transition: `opacity ${FADE_OUT_MS}ms ease-out`,
      overflow: 'hidden',
      boxSizing: 'border-box',
    });

    const scanline = document.createElement('div');
    scanline.className = 'zone-preload-scanline';
    scanline.setAttribute('aria-hidden', 'true');
    applyStyles(scanline, {
      position: 'absolute',
      left: '0',
      right: '0',
      top: '0',
      height: '2px',
      background:
        'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--ui-accent-primary) 35%, transparent) 50%, transparent 100%)',
      pointerEvents: 'none',
    });

    const card = document.createElement('div');
    card.className = 'zone-preload-card';
    applyStyles(card, {
      width: 'min(560px, 100%)',
      background: 'var(--ui-surface-base)',
      border: '1px solid var(--ui-border-subtle)',
      borderTop: '2px solid var(--ui-danger-fill)',
      borderBottom: '2px solid var(--ui-accent-primary)',
      padding: '24px 28px',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      position: 'relative',
      boxSizing: 'border-box',
    });

    const header = document.createElement('div');
    header.className = 'zone-preload-header';
    applyStyles(header, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
    });

    const kickerWrap = document.createElement('div');
    applyStyles(kickerWrap, {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
    });

    const pulseDot = document.createElement('span');
    pulseDot.className = 'zone-preload-pulse';
    pulseDot.setAttribute('aria-hidden', 'true');
    applyStyles(pulseDot, {
      width: '7px',
      height: '7px',
      display: 'inline-block',
      background: 'var(--ui-danger-fill)',
    });

    const kicker = document.createElement('span');
    kicker.className = 'zone-preload-kicker';
    kicker.textContent = 'SYS // SECTOR TRANSIT';
    applyStyles(kicker, {
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      fontSize: '0.6875rem',
      fontWeight: '500',
      letterSpacing: '0.16em',
      color: 'var(--ui-on-accent)',
      background: 'var(--ui-ink)',
      padding: '2px 8px',
      textTransform: 'uppercase',
    });

    kickerWrap.append(pulseDot, kicker);

    percentEl = document.createElement('span');
    percentEl.className = 'zone-preload-pct';
    percentEl.setAttribute('data-testid', 'zone-preload-percent');
    percentEl.textContent = formatPercent(DEFAULT_INITIAL_PERCENT);
    applyStyles(percentEl, {
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      fontSize: '0.9375rem',
      fontWeight: '500',
      letterSpacing: '0.14em',
      fontVariantNumeric: 'tabular-nums',
      color: 'var(--ui-accent-primary)',
    });

    header.append(kickerWrap, percentEl);

    destinationEl = document.createElement('h2');
    destinationEl.className = 'zone-preload-destination';
    destinationEl.setAttribute('data-testid', 'zone-preload-destination');
    destinationEl.textContent = '';
    applyStyles(destinationEl, {
      fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
      fontWeight: '400',
      fontSize: 'clamp(1.25rem, 2.4vw, 1.85rem)',
      letterSpacing: '0.12em',
      lineHeight: '1.15',
      color: 'var(--ui-ink)',
      margin: '0',
      textTransform: 'uppercase',
    });

    const track = document.createElement('div');
    track.className = 'zone-preload-track';
    applyStyles(track, {
      width: '100%',
      height: '4px',
      background: 'var(--ui-surface-raised)',
      border: '1px solid var(--ui-border-subtle)',
      overflow: 'hidden',
      position: 'relative',
    });

    barFillEl = document.createElement('div');
    barFillEl.className = 'zone-preload-fill';
    barFillEl.setAttribute('data-testid', 'zone-preload-bar');
    applyStyles(barFillEl, {
      height: '100%',
      width: `${DEFAULT_INITIAL_PERCENT}%`,
      background: 'linear-gradient(90deg, var(--ui-danger-fill) 0%, var(--ui-accent-primary) 100%)',
      transition: 'width 180ms cubic-bezier(0.22, 1, 0.36, 1)',
    });
    track.append(barFillEl);

    const footer = document.createElement('div');
    footer.className = 'zone-preload-footer';
    applyStyles(footer, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
    });

    statusEl = document.createElement('span');
    statusEl.className = 'zone-preload-status';
    statusEl.setAttribute('data-testid', 'zone-preload-status');
    statusEl.textContent = DEFAULT_INITIAL_STATUS;
    applyStyles(statusEl, {
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      fontSize: '0.75rem',
      letterSpacing: '0.12em',
      color: 'var(--ui-ink-muted)',
      textTransform: 'uppercase',
    });

    const tagEl = document.createElement('span');
    tagEl.className = 'zone-preload-tag';
    tagEl.textContent = 'UPLINK // SYNC';
    applyStyles(tagEl, {
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      fontSize: '0.6875rem',
      letterSpacing: '0.14em',
      color: 'var(--ui-accent-primary)',
      textTransform: 'uppercase',
    });

    footer.append(statusEl, tagEl);
    card.append(header, destinationEl, track, footer);
    root.append(scanline, card);
    document.body?.append(root);
  }

  function applyProgressVisuals(percent: number, status?: string): void {
    const clamped = clampPercent(percent);
    if (percentEl) percentEl.textContent = formatPercent(clamped);
    if (barFillEl) barFillEl.style.width = `${clamped}%`;
    if (root) root.setAttribute('aria-valuenow', String(clamped));
    if (status !== undefined && statusEl) {
      statusEl.textContent = status;
    }
  }

  function hideImmediately(): void {
    clearFadeTimer();
    markZonePreloadVisible(visibilityToken, false);
    if (!root) return;
    root.classList.remove('is-fading');
    root.hidden = true;
    root.setAttribute('data-state', 'hidden');
    applyStyles(root, {
      display: 'none',
      opacity: '0',
      pointerEvents: 'none',
    });
  }

  let shownOnce = false;
  return {
    async show(destinationLabel: string, initialStatus?: string, reduceFlashing = false): Promise<void> {
      if (disposed) return;
      clearFadeTimer();
      ensureMounted();
      if (!root) return;

      root.setAttribute('data-reduce-flashing', String(reduceFlashing));
      root.hidden = false;
      root.classList.remove('is-fading');
      root.setAttribute('data-state', 'visible');
      markZonePreloadVisible(visibilityToken, true);
      applyStyles(root, {
        display: 'flex',
        opacity: '1',
        pointerEvents: 'auto',
      });

      if (destinationEl) {
        destinationEl.textContent = destinationLabel;
        // Outside the HUD: ask for the setting of the whole page.
        if (!isReducedMotion()) reveal.say(destinationEl);
      }
      applyProgressVisuals(DEFAULT_INITIAL_PERCENT, initialStatus ?? DEFAULT_INITIAL_STATUS);

      const firstShow = !shownOnce;
      shownOnce = true;
      const canAnimate = typeof root.animate === 'function';
      // Cover the outgoing map before rebuilding the scene underneath it.
      // On the first show (from the black void title screen), skip the 160 ms fade-in animation so
      // zone geometry and asset fetches start immediately.
      if (!firstShow && !isReducedMotion(root) && canAnimate) {
        const fade = root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-in-out' });
        await fade.finished.catch(() => {});
      } else {
        await waitFrames(firstShow && canAnimate ? 1 : 2);
      }
    },

    async setProgress(percent: number, status?: string): Promise<void> {
      if (disposed || !root) return;
      applyProgressVisuals(percent, status);
      await waitFrames(1);
    },

    finish(): void {
      if (disposed || !root) return;
      clearFadeTimer();
      applyProgressVisuals(100, READY_STATUS);

      if (isReducedMotion(root)) {
        hideImmediately();
        return;
      }

      root.classList.add('is-fading');
      root.setAttribute('data-state', 'fading');
      markZonePreloadVisible(visibilityToken, false);
      applyStyles(root, {
        opacity: '0',
        pointerEvents: 'none',
      });

      fadeTimer = setTimeout(() => {
        fadeTimer = null;
        hideImmediately();
      }, FADE_OUT_MS);
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      markZonePreloadVisible(visibilityToken, false);
      reveal.dispose();
      clearFadeTimer();
      for (const cancel of Array.from(activeFrameCleanups)) {
        cancel();
      }
      activeFrameCleanups.clear();
      root?.remove();
      styleEl?.remove();
      root = null;
      styleEl = null;
      destinationEl = null;
      percentEl = null;
      barFillEl = null;
      statusEl = null;
    },
  };
}
