/**
 * Reusable Viewport Orbital Glitch Transition Overlay.
 *
 * Plays deterministic CW/CCW logarithmic orbital glitch transitions across Hub entries
 * and Sector travel transitions using pre-allocated buffers (zero per-frame heap allocations).
 * Immediately bypassed when `?test=1` or reduced motion is active.
 */
import {
  createOrbitalGlitchFrame,
  ORBITAL_GLITCH_PALETTE,
  type OrbitalGlitchVariant,
  sampleOrbitalGlitchFrame,
  selectOrbitalGlitchVariant,
} from '../../engine/orbitalGlitchVariants';
import { createEntryGlitchBurst, resizeEntryBuffer, rollEntryGlitchBurst } from './entryGlitchBurst';
import {
  applyStyles,
  DEFAULT_DURATION_MS,
  MIN_DURATION_MS,
  nowMs,
  type OrbitalGlitchVariantId,
  type OrbitalTransitionOverlay,
  type OrbitalTransitionPlayOptions,
  readWindowSeed,
  renderOverlayFrame,
  shouldSkipTransition,
  VARIANT_BY_ID,
} from './orbitalFrames';

export type {
  KnownOrbitalGlitchVariantId,
  OrbitalGlitchVariantId,
  OrbitalTransitionOverlay,
  OrbitalTransitionPlayOptions,
} from './orbitalFrames';

export function createOrbitalTransitionOverlay(root?: HTMLElement): OrbitalTransitionOverlay {
  if (typeof document === 'undefined') {
    return {
      el: null as unknown as HTMLElement,
      play() {},
      setEnabled() {},
      isPlaying: () => false,
      lastVariantId: () => undefined,
      stop() {},
      dispose() {},
    };
  }

  const mountTarget = root ?? document.body;

  const el = document.createElement('div');
  el.className = 'orbital-transition-overlay';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('data-testid', 'orbital-transition-overlay');
  el.hidden = true;
  applyStyles(el, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '95',
    overflow: 'hidden',
    display: 'none',
  });

  const canvas = document.createElement('canvas');
  canvas.className = 'orbital-transition-canvas';
  applyStyles(canvas, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'block',
    pointerEvents: 'none',
  });

  const labelEl = document.createElement('div');
  labelEl.className = 'orbital-transition-label';
  labelEl.setAttribute('data-testid', 'orbital-transition-label');
  labelEl.hidden = true;
  applyStyles(labelEl, {
    position: 'absolute',
    left: '24px',
    bottom: '24px',
    padding: '4px 10px',
    background: ORBITAL_GLITCH_PALETTE.voidBlack,
    color: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    border: '1px solid #3A3D45',
    borderLeft: `2px solid ${ORBITAL_GLITCH_PALETTE.industrialCyan}`,
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    pointerEvents: 'none',
    display: 'none',
  });

  el.append(canvas, labelEl);

  if (!shouldSkipTransition(mountTarget) && mountTarget && typeof mountTarget.append === 'function') {
    mountTarget.append(el);
  }

  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  const glitchFrame = createOrbitalGlitchFrame();
  const entryBurst = createEntryGlitchBurst();
  const nodeX = new Float64Array(7);
  const nodeY = new Float64Array(7);
  const defaultSeed = readWindowSeed();
  let transitionIndex = 0;
  let lastId: OrbitalGlitchVariantId | undefined;
  let activeVariant: OrbitalGlitchVariant | null = null;
  let playing = false;
  let disposed = false;
  let raf = 0;
  let startMs = 0;
  let durationMs = DEFAULT_DURATION_MS;

  const resize = () => resizeEntryBuffer(canvas);
  const listeners = new AbortController();
  if (typeof window !== 'undefined') {
    resize();
    window.addEventListener?.('resize', resize, { signal: listeners.signal });
  }

  const cancelLoop = () => {
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    raf = 0;
  };
  const stop = () => {
    cancelLoop();
    playing = false;
    activeVariant = null;
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    el.hidden = true;
    applyStyles(el, { display: 'none' });
    labelEl.textContent = '';
    labelEl.hidden = true;
    applyStyles(labelEl, { display: 'none' });
  };
  const tick = (now: number) => {
    if (!playing || disposed || !activeVariant) return;
    if (shouldSkipTransition(el)) {
      stop();
      return;
    }
    const elapsed = Math.max(0, now - startMs);
    const tNorm = Math.min(1, elapsed / durationMs);
    const alpha = Math.min(1, elapsed / Math.min(130, durationMs * 0.13), (1 - tNorm) / 0.28);
    el.style.opacity = String(alpha * alpha * (3 - 2 * alpha));
    sampleOrbitalGlitchFrame(activeVariant, tNorm, glitchFrame, false);
    if (ctx) {
      renderOverlayFrame(
        ctx,
        canvas.width,
        canvas.height,
        tNorm,
        elapsed,
        activeVariant,
        glitchFrame,
        nodeX,
        nodeY,
        entryBurst,
      );
    }
    if (tNorm >= 1 || typeof requestAnimationFrame !== 'function') {
      stop();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  let enabled = true;
  const setEnabled = (on: boolean) => {
    enabled = on;
    if (!on) stop();
  };

  const play = (opts?: OrbitalTransitionPlayOptions) => {
    if (disposed) return;
    if (!enabled || shouldSkipTransition(mountTarget) || shouldSkipTransition(el)) {
      stop();
      return;
    }
    cancelLoop();
    const explicitVariant = opts?.variantId !== undefined ? VARIANT_BY_ID.get(opts.variantId) : undefined;
    const seed = opts?.seed !== undefined && Number.isFinite(opts.seed) ? opts.seed | 0 : defaultSeed;
    const chosen = explicitVariant ?? selectOrbitalGlitchVariant(seed, transitionIndex, lastId);
    const burstIndex = transitionIndex++;
    lastId = chosen.id;
    activeVariant = chosen;
    durationMs =
      opts?.durationMs !== undefined && Number.isFinite(opts.durationMs)
        ? Math.max(MIN_DURATION_MS, opts.durationMs)
        : DEFAULT_DURATION_MS;
    rollEntryGlitchBurst(entryBurst, seed, burstIndex, durationMs);
    startMs = nowMs();
    el.setAttribute('data-glitch-variant', chosen.id);
    el.setAttribute('data-glitch-profile', chosen.glitchProfile);
    el.setAttribute('data-glitch-direction', chosen.direction > 0 ? 'cw' : 'ccw');
    el.setAttribute('data-entry-glitches', entryBurst.signature);

    const label = opts?.label?.trim();
    labelEl.textContent = label ?? '';
    labelEl.hidden = !label;
    applyStyles(
      labelEl,
      label ? { display: 'inline-block', borderLeft: `2px solid ${chosen.accentHex}` } : { display: 'none' },
    );

    if (!el.parentNode && mountTarget && typeof mountTarget.append === 'function') mountTarget.append(el);
    resize();
    el.hidden = false;
    applyStyles(el, { display: 'block', opacity: '0' });
    playing = true;
    if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
    else stop();
  };

  const dispose = () => {
    if (disposed) return;
    stop();
    disposed = true;
    listeners.abort();
    el.remove();
  };

  return {
    el,
    play,
    isPlaying: () => playing,
    lastVariantId: () => lastId,
    setEnabled,
    stop,
    dispose,
  };
}
