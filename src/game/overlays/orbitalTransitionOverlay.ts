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
  ORBITAL_GLITCH_VARIANTS,
  type OrbitalGlitchFrame,
  type OrbitalGlitchVariant,
  sampleOrbitalGlitchFrame,
  selectOrbitalGlitchVariant,
} from '../../engine/orbitalGlitchVariants';
import { isReducedMotion } from '../../engine/reducedMotion';
import {
  createEntryGlitchBurst,
  type EntryGlitchBurstState,
  renderEntryGlitchBurst,
  rollEntryGlitchBurst,
} from './entryGlitchBurst';

export type KnownOrbitalGlitchVariantId =
  | 'spiral_iris_cw'
  | 'counter_vortex_ccw'
  | 'hex_shutter_cw'
  | 'ferrofluid_eddy_ccw'
  | 'radar_sweep_cw'
  | 'dual_contra_rings_ccw'
  | 'coriolis_shear_cw'
  | 'aperture_blades_ccw'
  | 'prism_refraction_cw'
  | 'conduit_pulse_ccw'
  | 'crt_degauss_cw'
  | 'monolith_slits_ccw'
  | 'signal_lock_reticle_cw'
  | 'bleach_whirl_ccw';

export type OrbitalGlitchVariantId = KnownOrbitalGlitchVariantId | (string & Record<never, never>);

export interface OrbitalTransitionPlayOptions {
  variantId?: OrbitalGlitchVariantId;
  seed?: number;
  durationMs?: number;
  label?: string;
}

export interface OrbitalTransitionOverlay {
  readonly el: HTMLElement;
  play(opts?: OrbitalTransitionPlayOptions): void;
  /** Off with *Reduce flashing*: only the plain fade of the picture remains. Stops a running one. */
  setEnabled(enabled: boolean): void;
  isPlaying(): boolean;
  lastVariantId(): OrbitalGlitchVariantId | undefined;
  stop(): void;
  dispose(): void;
}

const DEFAULT_SEED = 104729;
const DEFAULT_DURATION_MS = 520;
const MIN_DURATION_MS = 16;
const TAU = Math.PI * 2;
const VARIANT_BY_ID = new Map<string, OrbitalGlitchVariant>(ORBITAL_GLITCH_VARIANTS.map((v) => [v.id, v]));

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

function readWindowSeed(): number {
  if (typeof window === 'undefined') return DEFAULT_SEED;
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (raw !== null) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) return parsed | 0;
  }
  return window.crypto?.getRandomValues(new Uint32Array(1))[0] ?? DEFAULT_SEED;
}

function isTestQueryActive(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(window.location.search).get('test') === '1';
}

function shouldSkipTransition(el?: Element): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return true;
  if (isTestQueryActive()) return true;
  if (isReducedMotion()) return true;
  return el ? isReducedMotion(el) : false;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function renderGlitchProfile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  R: number,
  tNorm: number,
  variant: OrbitalGlitchVariant,
  frame: OrbitalGlitchFrame,
  baseAlpha: number,
): void {
  const intensity = frame.glitchIntensity;
  if (intensity <= 0.002) return;

  const accentHex = variant.accentHex;
  const whiteHex = ORBITAL_GLITCH_PALETTE.monochromeWhite;

  switch (variant.glitchProfile) {
    case 'distortion': {
      const warpAmp = R * 0.095 * intensity;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = baseAlpha * (0.26 + 0.44 * intensity);
      for (let ring = 0; ring < 2; ring++) {
        const baseR = R * (0.48 + ring * 0.34) * (0.72 + 0.28 * frame.radiusNorm);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const theta = (i / 48) * TAU;
          const wave =
            Math.sin(theta * (3 + ring) + frame.angleRad * 1.4) * warpAmp +
            Math.cos(theta * 5 - tNorm * 8.0 * frame.direction) * warpAmp * 0.45;
          const px = cx + Math.cos(theta) * (baseR + wave);
          const py = cy + Math.sin(theta) * (baseR + wave);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      break;
    }
    case 'jitter': {
      const ox = frame.jitterX * R * 0.07;
      const oy = frame.jitterY * R * 0.07;
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = baseAlpha * (0.34 + 0.48 * intensity);
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, R * (0.6 + 0.24 * frame.radiusNorm), 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = whiteHex;
      ctx.globalAlpha = baseAlpha * (0.2 + 0.28 * intensity);
      ctx.beginPath();
      ctx.moveTo(cx + ox - R * 0.96, cy + oy);
      ctx.lineTo(cx + ox + R * 0.96, cy + oy);
      ctx.moveTo(cx - ox, cy - oy - R * 0.96);
      ctx.lineTo(cx - ox, cy - oy + R * 0.96);
      ctx.stroke();
      break;
    }
    case 'noise': {
      const count = 42;
      const stepHash = Math.floor(tNorm * 44) | 0;
      for (let i = 0; i < count; i++) {
        let s = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(stepHash + 7, 0x85ebca6b)) >>> 0;
        s ^= s >>> 15;
        s = Math.imul(s, 0x7feb352d) >>> 0;
        const rx = ((s & 0xffff) / 65535) * w;
        const ry = (((s >>> 16) & 0xffff) / 65535) * h;
        const tickW = 4 + ((s >>> 8) & 31) * (0.4 + frame.noiseAmp);
        if (i % 4 === 0) {
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = baseAlpha * Math.min(1, 0.32 * frame.noiseAmp);
        } else {
          ctx.fillStyle = whiteHex;
          ctx.globalAlpha = baseAlpha * Math.min(1, 0.2 * frame.noiseAmp);
        }
        ctx.fillRect(rx, ry, tickW, 1.3);
      }
      break;
    }
    case 'slice_shear': {
      const bands = 7;
      const bandH = Math.max(4, Math.floor(h / 26));
      for (let b = 0; b < bands; b++) {
        const yFrac = 0.14 + (b / (bands - 1)) * 0.72;
        const sy = Math.floor(h * yFrac);
        const dirSign = b % 2 === 0 ? 1 : -1;
        const shift = frame.shearOffset * R * 0.28 * dirSign;
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = baseAlpha * 0.18 * intensity;
        ctx.fillRect(cx - R * 1.15 + shift, sy, R * 2.3, bandH * 0.35);
        ctx.fillStyle = whiteHex;
        ctx.globalAlpha = baseAlpha * 0.26 * intensity;
        ctx.fillRect(cx - R * 0.85 - shift * 0.6, sy + 2, R * 1.7, 1);
      }
      break;
    }
    case 'chromatic_split': {
      const delta = frame.chromaShift * R * 0.085;
      const rRing = R * (0.54 + 0.32 * frame.radiusNorm);
      ctx.lineWidth = 1.1;

      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.crimsonPulse;
      ctx.globalAlpha = baseAlpha * 0.46 * intensity;
      ctx.beginPath();
      ctx.arc(cx - delta, cy - delta * 0.35, rRing, frame.angleRad, frame.angleRad + Math.PI * 1.55);
      ctx.stroke();

      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.industrialCyan;
      ctx.globalAlpha = baseAlpha * 0.46 * intensity;
      ctx.beginPath();
      ctx.arc(cx + delta, cy + delta * 0.35, rRing, frame.angleRad + 0.45, frame.angleRad + Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.ultraviolet;
      ctx.globalAlpha = baseAlpha * 0.38 * intensity;
      ctx.beginPath();
      ctx.arc(cx, cy - delta * 0.7, rRing * 0.82, -frame.angleRad, -frame.angleRad + Math.PI * 1.4);
      ctx.stroke();
      break;
    }
    case 'block_quantize': {
      const cell = Math.max(10, Math.floor(R * 0.14));
      const sectors = 12;
      const orbitR = R * (0.48 + 0.46 * frame.radiusNorm);
      for (let i = 0; i < sectors; i++) {
        const a = frame.angleRad + (i / sectors) * TAU;
        const gx = Math.round((cx + Math.cos(a) * orbitR) / cell) * cell;
        const gy = Math.round((cy + Math.sin(a) * orbitR) / cell) * cell;
        if (i % 3 === 0) {
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = baseAlpha * 0.32 * intensity;
        } else {
          ctx.fillStyle = whiteHex;
          ctx.globalAlpha = baseAlpha * 0.16 * intensity;
        }
        ctx.fillRect(gx - cell * 0.4, gy - cell * 0.4, cell * 0.8, cell * 0.8);
      }
      break;
    }
    case 'phosphor_persistence': {
      const tailSegments = 8;
      const sweepR = R * (0.64 + 0.24 * frame.radiusNorm);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = accentHex;
      for (let i = 0; i < tailSegments; i++) {
        const frac = 1 - i / tailSegments;
        const startA = frame.angleRad - frame.direction * (i * 0.22);
        const endA = startA - frame.direction * 0.2;
        ctx.globalAlpha = baseAlpha * 0.48 * frac * intensity;
        ctx.beginPath();
        ctx.arc(cx, cy, sweepR * (0.94 + i * 0.018), Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();
      }
      ctx.strokeStyle = whiteHex;
      ctx.globalAlpha = baseAlpha * 0.58 * intensity;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(frame.angleRad) * sweepR, cy + Math.sin(frame.angleRad) * sweepR);
      ctx.stroke();
      break;
    }
    case 'signal_dropout': {
      if (frame.dropoutMask > 0.04) {
        const barCount = 4;
        for (let b = 0; b < barCount; b++) {
          const by = Math.floor(h * (0.18 + b * 0.21 + 0.03 * Math.sin(tNorm * 32 + b)));
          const bh = Math.max(3, Math.floor(h * 0.025 * frame.dropoutMask));
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
          ctx.globalAlpha = baseAlpha * 0.9;
          ctx.fillRect(0, by, w, bh);
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = baseAlpha * 0.55 * frame.dropoutMask;
          ctx.fillRect(cx - R * 1.1, by, R * 2.2, 1);
        }
      }
      break;
    }
  }
}

function renderOverlayFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tNorm: number,
  elapsedMs: number,
  variant: OrbitalGlitchVariant,
  frame: OrbitalGlitchFrame,
  nodeX: Float64Array,
  nodeY: Float64Array,
  entryBurst: EntryGlitchBurstState,
): void {
  ctx.clearRect(0, 0, w, h);
  const envelope = Math.max(0, 1 - tNorm * tNorm);
  if (envelope <= 0.001) return;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const R = Math.min(w, h) * 0.36;
  const accentHex = variant.accentHex;
  const whiteHex = ORBITAL_GLITCH_PALETTE.monochromeWhite;
  ctx.save();
  ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
  ctx.globalAlpha = 0.22 * envelope * (1 - tNorm * 0.55);
  ctx.fillRect(0, 0, w, h);

  const jitterPxX = frame.jitterX * R * 0.032;
  const jitterPxY = frame.jitterY * R * 0.032;
  const canvasRot = frame.angleRad * 0.48 + tNorm * 0.22 * frame.direction;
  const canvasScale = 0.9 + 0.1 * (1 - frame.radiusNorm * 0.55);

  ctx.save();
  ctx.translate(cx + jitterPxX, cy + jitterPxY);
  ctx.rotate(canvasRot);
  ctx.scale(canvasScale, canvasScale);
  ctx.translate(-cx, -cy);

  ctx.lineWidth = 0.85;
  for (let k = 1; k <= 4; k++) {
    const rk = R * (0.34 * k) * (0.9 + 0.1 * frame.radiusNorm);
    if (k === 3) {
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = envelope * 0.34;
    } else {
      ctx.strokeStyle = whiteHex;
      ctx.globalAlpha = envelope * 0.12;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rk, 0, TAU);
    ctx.stroke();
  }

  ctx.strokeStyle = whiteHex;
  ctx.globalAlpha = envelope * 0.1;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.stroke();

  // 2. Logarithmic CW/CCW converging spiral arc.
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = envelope * (0.28 + 0.42 * frame.glitchIntensity);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const spiralSegs = 40;
  for (let i = 0; i <= spiralSegs; i++) {
    const u = i / spiralSegs;
    const a = frame.angleRad + frame.direction * u * Math.PI * 2.4;
    const sr = R * (0.24 + 0.86 * (1 - u) * (0.45 + 0.55 * frame.radiusNorm));
    const sx = cx + Math.cos(a) * sr;
    const sy = cy + Math.sin(a) * sr;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // 3. Orbiting triangulation chords & pinpoint telemetry nodes using pre-allocated buffers.
  for (let n = 0; n < 7; n++) {
    const a =
      (tNorm * (0.42 + n * 0.09) + frame.angleRad * 0.28) *
        (n % 2 === 0 ? frame.direction : -frame.direction) +
      n * 0.9;
    const rn = R * (0.52 + (n % 3) * 0.26);
    const nx = cx + Math.cos(a) * rn;
    const ny = cy + Math.sin(a) * rn;
    nodeX[n] = nx;
    nodeY[n] = ny;

    if (n === 1) {
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = envelope * 0.5;
    } else {
      ctx.strokeStyle = whiteHex;
      ctx.globalAlpha = envelope * 0.42;
    }
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, rn, a - 0.26, a);
    ctx.stroke();

    ctx.fillStyle = n === 0 ? ORBITAL_GLITCH_PALETTE.crimsonPulse : n === 1 ? accentHex : whiteHex;
    ctx.globalAlpha = envelope * 0.85;
    ctx.beginPath();
    ctx.arc(nx, ny, n === 0 ? 2.6 : 2.0, 0, TAU);
    ctx.fill();
  }

  ctx.strokeStyle = whiteHex;
  ctx.globalAlpha = envelope * 0.16;
  ctx.lineWidth = 0.65;
  for (let i = 0; i < 7; i++) {
    const j = (i + 2) % 7;
    ctx.beginPath();
    ctx.moveTo(nodeX[i] ?? cx, nodeY[i] ?? cy);
    ctx.lineTo(nodeX[j] ?? cx, nodeY[j] ?? cy);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Variant-specific glitch profile signature in viewport space.
  renderGlitchProfile(ctx, w, h, cx, cy, R, tNorm, variant, frame, envelope);
  renderEntryGlitchBurst(ctx, w, h, elapsedMs, accentHex, entryBurst);
  ctx.restore();
}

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

  const resize = () => {
    if (typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const iw = window.innerWidth || 1280;
    const ih = window.innerHeight || 720;
    canvas.width = Math.max(320, Math.floor(iw * dpr));
    canvas.height = Math.max(240, Math.floor(ih * dpr));
  };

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
    const alpha = Math.min(1, tNorm / 0.13, (1 - tNorm) / 0.28);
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
