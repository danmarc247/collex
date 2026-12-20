/**
 * Generative Orbital Glitch & Astrolabe Boot Loader for Outpost-04 (Projection Sanctuary).
 *
 * Ultra-cheap (<2ms/frame 2D canvas) generative telemetry sequence:
 *  - Stark #000000 matte void framing with 1px architectural hairlines (#3A3D45)
 *  - Crisp Bodoni Moda COLLEX display mark + gritty IBM Plex Mono Outpost-04 telemetry boot lines
 *  - 14 deterministic CW/CCW logarithmic orbital glitch variants with distinct visual profiles
 *  - Smooth logarithmic GSAP reveals (`expo.out`), immediately skipped under `?test=1` or `prefers-reduced-motion`.
 */
import { BUILD_LABEL } from '../../build';
import { animateTitleScreen } from '../../engine/gsapUi';
import {
  createOrbitalGlitchFrame,
  ORBITAL_GLITCH_PALETTE,
  type OrbitalGlitchFrame,
  type OrbitalGlitchVariant,
  sampleOrbitalGlitchFrame,
  selectOrbitalGlitchVariant,
} from '../../engine/orbitalGlitchVariants';
import { isReducedMotion } from '../../engine/reducedMotion';

export interface IntroLoader {
  setProgress(pct: number, phase: string): void;
  finish(): void;
  abort(): void;
  dispose(): void;
}

const OUTPOST_TELEMETRY_LINES = [
  'HUB // OUTPOST-04 (PROJECTION_SANCTUARY) — ROTUNDA BUS LOCKED',
  'ENV // SUMP CONDENSATE 04.2C · SODIUM BALLAST NOMINAL',
  'NET // SECTOR ZERO HEX LATTICE · CIPHER RELAY ARMED',
  'OPT // BARREL MONOLITH ARRAY · PARALLAX CALIBRATED',
  'RDY // PERIMETER SEAL NOMINAL · AWAITING OPERATIVE UPLINK',
] as const;

/**
 * Deterministic, pure hard-sci-fi telemetry boot lines for Outpost-04 (`projection_sanctuary`).
 * Zero randomness or wall-clock calls; safe in Node tests and browser boot.
 */
export function getOutpostBootLines(
  hubId = 'projection_sanctuary',
  buildLabel: string = BUILD_LABEL,
): readonly string[] {
  const normalized = hubId
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');
  const hubHeader =
    normalized === 'PROJECTION_SANCTUARY' || normalized === 'OUTPOST_04'
      ? 'HUB // OUTPOST-04 (PROJECTION_SANCTUARY) — ROTUNDA BUS LOCKED'
      : `HUB // ${normalized} — SECTOR BUS LOCKED`;
  return [
    `[00.04] SYS // ${buildLabel.toUpperCase()} — UNIT K-04 CHASSIS COLD-BOOT`,
    `[00.14] ${hubHeader}`,
    `[00.29] ${OUTPOST_TELEMETRY_LINES[1]}`,
    `[00.47] ${OUTPOST_TELEMETRY_LINES[2]}`,
    `[00.72] ${OUTPOST_TELEMETRY_LINES[3]}`,
    `[00.94] ${OUTPOST_TELEMETRY_LINES[4]}`,
  ];
}

function isTestQueryActive(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(window.location.search).get('test') === '1';
}

function shouldSkipIntro(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return true;
  if (isTestQueryActive()) return true;
  return isReducedMotion();
}

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

let bootTransitionCounter = 0;
let lastBootVariantId: string | undefined;

function accentRgbString(hex: string): string {
  switch (hex) {
    case ORBITAL_GLITCH_PALETTE.industrialCyan:
      return '24, 224, 208';
    case ORBITAL_GLITCH_PALETTE.crimsonPulse:
      return '255, 36, 66';
    case ORBITAL_GLITCH_PALETTE.sodiumAmber:
      return '255, 179, 71';
    case ORBITAL_GLITCH_PALETTE.ultraviolet:
      return '122, 60, 255';
    default:
      return '245, 245, 247';
  }
}

function selectBootOrbitalVariant(): OrbitalGlitchVariant {
  let seed = 104729;
  let index = bootTransitionCounter;
  let prevId = lastBootVariantId;

  if (typeof window !== 'undefined') {
    const rawSeed = new URLSearchParams(window.location.search).get('seed');
    if (rawSeed !== null) {
      const parsed = Number.parseInt(rawSeed, 10);
      if (Number.isFinite(parsed)) seed = parsed | 0;
    }
    try {
      const storedIdx = window.sessionStorage?.getItem('collex:intro-glitch-index');
      const storedPrev = window.sessionStorage?.getItem('collex:intro-glitch-prev');
      if (storedIdx !== null) {
        const parsedIdx = Number.parseInt(storedIdx, 10);
        if (Number.isFinite(parsedIdx)) index = Math.max(index, parsedIdx);
      }
      if (storedPrev) prevId = storedPrev;
    } catch {
      // Storage may be restricted in sandboxed contexts; in-memory counter remains valid.
    }
  }

  const chosen = selectOrbitalGlitchVariant(seed, index, prevId);
  bootTransitionCounter = index + 1;
  lastBootVariantId = chosen.id;

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage?.setItem('collex:intro-glitch-index', String(bootTransitionCounter));
      window.sessionStorage?.setItem('collex:intro-glitch-prev', chosen.id);
    } catch {
      // Ignore storage write denial.
    }
  }

  return chosen;
}

function renderOrbitalGlitchProfile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  R: number,
  t: number,
  variant: OrbitalGlitchVariant,
  frame: OrbitalGlitchFrame,
  accentRgb: string,
): void {
  const intensity = frame.glitchIntensity;
  if (intensity <= 0.002) return;

  switch (variant.glitchProfile) {
    case 'distortion': {
      const warpAmp = R * 0.09 * intensity;
      ctx.strokeStyle = `rgba(${accentRgb}, ${(0.22 + 0.38 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      for (let ring = 0; ring < 2; ring++) {
        const baseR = R * (0.48 + ring * 0.34) * (0.72 + 0.28 * frame.radiusNorm);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const theta = (i / 48) * Math.PI * 2;
          const wave =
            Math.sin(theta * (3 + ring) + frame.angleRad * 1.4) * warpAmp +
            Math.cos(theta * 5 - t * 4.5 * frame.direction) * warpAmp * 0.45;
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
      const ox = frame.jitterX * R * 0.065;
      const oy = frame.jitterY * R * 0.065;
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = `rgba(${accentRgb}, ${(0.3 + 0.45 * intensity).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, R * (0.62 + 0.22 * frame.radiusNorm), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(245, 245, 247, ${(0.18 + 0.25 * intensity).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx + ox - R * 0.95, cy + oy);
      ctx.lineTo(cx + ox + R * 0.95, cy + oy);
      ctx.moveTo(cx - ox, cy - oy - R * 0.95);
      ctx.lineTo(cx - ox, cy - oy + R * 0.95);
      ctx.stroke();
      break;
    }
    case 'noise': {
      const count = 42;
      const stepHash = Math.floor(t * 24) | 0;
      for (let i = 0; i < count; i++) {
        let s = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(stepHash + 7, 0x85ebca6b)) >>> 0;
        s ^= s >>> 15;
        s = Math.imul(s, 0x7feb352d) >>> 0;
        const rx = ((s & 0xffff) / 65535) * w;
        const ry = (((s >>> 16) & 0xffff) / 65535) * h;
        const tickW = 4 + ((s >>> 8) & 31) * (0.4 + frame.noiseAmp);
        ctx.fillStyle =
          i % 4 === 0
            ? `rgba(${accentRgb}, ${(0.28 * frame.noiseAmp).toFixed(3)})`
            : `rgba(245, 245, 247, ${(0.18 * frame.noiseAmp).toFixed(3)})`;
        ctx.fillRect(rx, ry, tickW, 1.2);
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
        ctx.fillStyle = `rgba(${accentRgb}, ${(0.14 * intensity).toFixed(3)})`;
        ctx.fillRect(cx - R * 1.15 + shift, sy, R * 2.3, bandH * 0.35);
        ctx.fillStyle = `rgba(245, 245, 247, ${(0.22 * intensity).toFixed(3)})`;
        ctx.fillRect(cx - R * 0.85 - shift * 0.6, sy + 2, R * 1.7, 1);
      }
      break;
    }
    case 'chromatic_split': {
      const delta = frame.chromaShift * R * 0.085;
      const rRing = R * (0.54 + 0.32 * frame.radiusNorm);
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = `rgba(255, 36, 66, ${(0.42 * intensity).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx - delta, cy - delta * 0.35, rRing, frame.angleRad, frame.angleRad + Math.PI * 1.55);
      ctx.stroke();

      ctx.strokeStyle = `rgba(24, 224, 208, ${(0.42 * intensity).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + delta, cy + delta * 0.35, rRing, frame.angleRad + 0.45, frame.angleRad + Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = `rgba(122, 60, 255, ${(0.34 * intensity).toFixed(3)})`;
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
        const a = frame.angleRad + (i / sectors) * Math.PI * 2;
        const gx = Math.round((cx + Math.cos(a) * orbitR) / cell) * cell;
        const gy = Math.round((cy + Math.sin(a) * orbitR) / cell) * cell;
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(${accentRgb}, ${(0.28 * intensity).toFixed(3)})`
            : `rgba(245, 245, 247, ${(0.14 * intensity).toFixed(3)})`;
        ctx.fillRect(gx - cell * 0.4, gy - cell * 0.4, cell * 0.8, cell * 0.8);
      }
      break;
    }
    case 'phosphor_persistence': {
      const tailSegments = 8;
      const sweepR = R * (0.64 + 0.24 * frame.radiusNorm);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < tailSegments; i++) {
        const frac = 1 - i / tailSegments;
        const startA = frame.angleRad - frame.direction * (i * 0.22);
        const endA = startA - frame.direction * 0.2;
        ctx.strokeStyle = `rgba(${accentRgb}, ${(0.45 * frac * intensity).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, sweepR * (0.94 + i * 0.018), Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(245, 245, 247, ${(0.55 * intensity).toFixed(3)})`;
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
          const by = Math.floor(h * (0.18 + b * 0.21 + 0.03 * Math.sin(t * 19 + b)));
          const bh = Math.max(3, Math.floor(h * 0.025 * frame.dropoutMask));
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
          ctx.fillRect(0, by, w, bh);
          ctx.fillStyle = `rgba(${accentRgb}, ${(0.5 * frame.dropoutMask).toFixed(3)})`;
          ctx.fillRect(cx - R * 1.1, by, R * 2.2, 1);
        }
      }
      break;
    }
  }
}

export function startIntroLoader(enabled: boolean): IntroLoader {
  if (typeof document !== 'undefined') {
    for (const old of document.querySelectorAll('.intro-loader')) old.remove();
    document.body?.classList?.remove('intro-active');
  }

  if (!enabled || shouldSkipIntro()) {
    return { setProgress() {}, finish() {}, abort() {}, dispose() {} };
  }

  const variant = selectBootOrbitalVariant();
  const accentRgb = accentRgbString(variant.accentHex);

  const root = document.createElement('div');
  root.className = 'intro-loader';
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('data-testid', 'intro-loader');
  root.setAttribute('data-glitch-variant', variant.id);
  root.setAttribute('data-glitch-profile', variant.glitchProfile);
  root.setAttribute('data-glitch-direction', variant.direction > 0 ? 'cw' : 'ccw');
  applyStyles(root, {
    background: ORBITAL_GLITCH_PALETTE.voidBlack,
    color: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    boxShadow: 'none',
  });

  const canvas = document.createElement('canvas');
  canvas.className = 'intro-loader-canvas';

  const frame = document.createElement('div');
  frame.className = 'intro-loader-frame';
  applyStyles(frame, {
    position: 'fixed',
    inset: '16px',
    border: '1px solid #3A3D45',
    borderTop: '2px solid #FF2442',
    borderBottom: '2px solid #18E0D0',
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '24px 28px 84px',
  });

  const header = document.createElement('div');
  header.className = 'intro-loader-header';
  applyStyles(header, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '6px',
  });

  const kicker = document.createElement('span');
  kicker.className = 'intro-loader-kicker';
  kicker.textContent = 'SYS // 04 — OUTPOST-04 TELEMETRY';
  applyStyles(kicker, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.625rem',
    fontWeight: '500',
    letterSpacing: '0.16em',
    color: '#000000',
    background: '#F5F5F7',
    padding: '2px 8px',
    textTransform: 'uppercase',
  });

  const logo = document.createElement('h1');
  logo.className = 'logo';
  logo.textContent = 'COLLEX';
  applyStyles(logo, {
    fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
    fontWeight: '400',
    fontSize: 'clamp(2.4rem, 5.2vw, 4.5rem)',
    letterSpacing: '0.18em',
    lineHeight: '1.05',
    color: '#F5F5F7',
    textShadow: 'none',
    margin: '4px 0 0',
    textTransform: 'uppercase',
  });

  const tagline = document.createElement('p');
  tagline.className = 'tagline';
  tagline.textContent = 'OUTPOST-04 // PROJECTION SANCTUARY';
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    letterSpacing: '0.18em',
    color: '#8C8C94',
    margin: '0',
    textTransform: 'uppercase',
  });

  header.append(kicker, logo, tagline);

  const bootLines = getOutpostBootLines('projection_sanctuary', BUILD_LABEL);
  const logEl = document.createElement('ul');
  logEl.className = 'intro-loader-log muted small';
  logEl.setAttribute('data-testid', 'intro-boot-log');
  applyStyles(logEl, {
    listStyle: 'none',
    margin: '0',
    padding: '8px 12px',
    background: '#000000',
    border: '1px solid #3A3D45',
    borderLeft: '2px solid #18E0D0',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    lineHeight: '1.5',
    letterSpacing: '0.1em',
    fontVariantNumeric: 'tabular-nums',
    maxWidth: '640px',
    color: '#8C8C94',
    textShadow: 'none',
  });

  const lineEls: HTMLElement[] = [];
  for (let i = 0; i < bootLines.length; i++) {
    const li = document.createElement('li');
    li.className = 'intro-loader-line';
    li.textContent = bootLines[i] ?? '';
    if (li.dataset) li.dataset.bootIndex = String(i);
    applyStyles(li, {
      color: i === 0 ? '#F5F5F7' : '#8C8C94',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    });
    logEl.append(li);
    lineEls.push(li);
  }

  frame.append(header, logEl);

  const info = document.createElement('div');
  info.className = 'intro-loader-meta';
  const pctEl = document.createElement('span');
  pctEl.className = 'intro-loader-pct';
  pctEl.textContent = '000%';
  const stageEl = document.createElement('span');
  stageEl.className = 'intro-loader-stage';
  stageEl.textContent = `INIT // ${BUILD_LABEL.toUpperCase()}`;
  applyStyles(stageEl, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    color: '#8C8C94',
    textShadow: 'none',
  });
  info.append(pctEl, stageEl);

  root.append(canvas, frame, info);
  document.body.classList.add('intro-active');
  document.body.append(root);

  try {
    animateTitleScreen(root);
  } catch {
    // Non-CSS test stubs may omit computed layout styles; static final styles are already applied.
  }

  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  let raf = 0;
  let targetPct = 8;
  let shownPct = 0;
  let done = false;
  let finishing = false;
  const nowFn = () => (typeof performance !== 'undefined' ? performance.now() : 0);
  const t0 = nowFn();
  const MIN_MS = 900;
  const glitchFrame = createOrbitalGlitchFrame();
  const nodeX = new Float64Array(7);
  const nodeY = new Float64Array(7);

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const iw = window.innerWidth || 1280;
    const ih = window.innerHeight || 720;
    canvas.width = Math.max(320, Math.floor(iw * dpr));
    canvas.height = Math.max(240, Math.floor(ih * dpr));
  };
  resize();
  window.addEventListener?.('resize', resize);

  let failSafeTimer: ReturnType<typeof setTimeout> | null = null;
  let removeTimer: ReturnType<typeof setTimeout> | null = null;

  function syncBootLines(pct: number): void {
    const activeCount = Math.max(1, Math.min(lineEls.length, Math.ceil((pct / 100) * lineEls.length)));
    for (let i = 0; i < lineEls.length; i++) {
      const li = lineEls[i];
      if (!li?.style) continue;
      li.style.color = i < activeCount ? '#F5F5F7' : '#8C8C94';
    }
  }

  function cleanup(): void {
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    raf = 0;
    if (failSafeTimer) clearTimeout(failSafeTimer);
    failSafeTimer = null;
    if (removeTimer) clearTimeout(removeTimer);
    removeTimer = null;
    window.removeEventListener?.('resize', resize);
    document.body?.classList?.remove('intro-active');
    root.remove();
  }

  function dismiss(): void {
    if (done) return;
    done = true;
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    raf = 0;
    if (failSafeTimer) clearTimeout(failSafeTimer);
    failSafeTimer = null;
    window.removeEventListener?.('resize', resize);
    root.classList.add('is-fading');
    // Phase 1: background fades in as loader dissolves; Phase 2: logo; Phase 3: menu.
    document.body?.classList?.remove('intro-active');
    document.body?.classList?.add('intro-reveal');
    removeTimer = setTimeout(() => {
      removeTimer = null;
      root.remove();
    }, 460);
  }

  function draw(now: number): void {
    if (done) return;
    const t = (now - t0) * 0.001;
    shownPct += (targetPct - shownPct) * 0.12;
    if (finishing && targetPct >= 100) shownPct = Math.min(100, shownPct + 2.4);
    pctEl.textContent = `${String(Math.round(shownPct)).padStart(3, '0')}%`;

    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.36;

      const tNorm = Math.min(1, t / 1.8);
      sampleOrbitalGlitchFrame(variant, tNorm, glitchFrame, false);

      ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
      ctx.fillRect(0, 0, w, h);

      // Smooth logarithmic fade-in and CW/CCW orbital sweep driven by the selected variant.
      const fadeIn = 1 - Math.exp(-t * 4.2);
      const jitterPxX = glitchFrame.jitterX * R * 0.028;
      const jitterPxY = glitchFrame.jitterY * R * 0.028;
      const canvasRot = glitchFrame.angleRad * 0.48 + t * 0.12 * glitchFrame.direction;
      const canvasScale = 0.9 + 0.1 * (1 - glitchFrame.radiusNorm * 0.55) * fadeIn;

      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.translate(cx + jitterPxX, cy + jitterPxY);
      ctx.rotate(canvasRot);
      ctx.scale(canvasScale, canvasScale);
      ctx.translate(-cx, -cy);

      // 1. Concentric hairline astrolabe rings & radial triangulation ticks.
      ctx.lineWidth = 0.85;
      for (let k = 1; k <= 4; k++) {
        const rk = R * (0.34 * k) * (0.9 + 0.1 * glitchFrame.radiusNorm);
        ctx.strokeStyle = k === 3 ? `rgba(${accentRgb}, 0.28)` : 'rgba(245, 245, 247, 0.10)';
        ctx.beginPath();
        ctx.arc(cx, cy, rk, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(245, 245, 247, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // 1b. Logarithmic CW/CCW orbital spiral arc converging inward with radial decay.
      ctx.strokeStyle = `rgba(${accentRgb}, ${(0.24 + 0.36 * glitchFrame.glitchIntensity).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      const spiralSegs = 40;
      for (let i = 0; i <= spiralSegs; i++) {
        const u = i / spiralSegs;
        const a = glitchFrame.angleRad + glitchFrame.direction * u * Math.PI * 2.4;
        const sr = R * (0.24 + 0.86 * (1 - u) * (0.45 + 0.55 * glitchFrame.radiusNorm));
        const sx = cx + Math.cos(a) * sr;
        const sy = cy + Math.sin(a) * sr;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // 2. Gossamer moiré silk-line ribbon bundle folding organically with orbital rotation.
      const strands = 32;
      const segs = 36;
      ctx.lineWidth = 0.75;
      for (let s = 0; s < strands; s++) {
        const sf = s / strands;
        const phase = sf * 1.45 + t * 0.55 * glitchFrame.direction;
        const alpha = (0.06 + 0.18 * Math.sin(sf * Math.PI)) * (0.75 + 0.25 * Math.sin(t * 1.3 + sf * 4));
        ctx.strokeStyle = s === 16 ? `rgba(${accentRgb}, 0.44)` : `rgba(245, 245, 247, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = (i / segs) * Math.PI * 2;
          const wobble =
            Math.sin(u * 2 + phase * 1.3) * 0.32 +
            Math.cos(u * 3 - t * 0.7 * glitchFrame.direction + sf * 2.1) * 0.22;
          const rx = R * (0.82 + wobble) * Math.cos(u + sf * 0.42) + Math.sin(u * 3 + phase) * R * 0.18;
          const ry =
            R * (0.58 - wobble * 0.7) * Math.sin(u * 2 - sf * 0.65 + t * 0.28) +
            Math.cos(u - phase) * R * 0.24;
          const rot = glitchFrame.angleRad * 0.18 + sf * 0.22 * glitchFrame.direction;
          const px = cx + rx * Math.cos(rot) - ry * Math.sin(rot);
          const py = cy + rx * Math.sin(rot) + ry * Math.cos(rot);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 3. Orbiting triangulation chords & crisp pinpoint telemetry nodes.
      for (let n = 0; n < 7; n++) {
        const a =
          (t * (0.28 + n * 0.07) + glitchFrame.angleRad * 0.25) *
            (n % 2 === 0 ? glitchFrame.direction : -glitchFrame.direction) +
          n * 0.9;
        const rn = R * (0.52 + (n % 3) * 0.26);
        const nx = cx + Math.cos(a) * rn;
        const ny = cy + Math.sin(a) * rn;
        nodeX[n] = nx;
        nodeY[n] = ny;
        ctx.strokeStyle = n === 1 ? `rgba(${accentRgb}, 0.48)` : 'rgba(245, 245, 247, 0.42)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(cx, cy, rn, a - 0.26, a);
        ctx.stroke();
        ctx.fillStyle =
          n === 0
            ? ORBITAL_GLITCH_PALETTE.crimsonPulse
            : n === 1
              ? variant.accentHex
              : ORBITAL_GLITCH_PALETTE.monochromeWhite;
        ctx.beginPath();
        ctx.arc(nx, ny, n === 0 ? 2.6 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(245, 245, 247, 0.14)';
      ctx.lineWidth = 0.65;
      for (let i = 0; i < 7; i++) {
        const j = (i + 2) % 7;
        ctx.beginPath();
        ctx.moveTo(nodeX[i] ?? cx, nodeY[i] ?? cy);
        ctx.lineTo(nodeX[j] ?? cx, nodeY[j] ?? cy);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Variant-specific glitch visual signature rendered in viewport space.
      renderOrbitalGlitchProfile(ctx, w, h, cx, cy, R, t, variant, glitchFrame, accentRgb);
    }

    if (finishing && now - t0 >= MIN_MS && shownPct >= 99) {
      dismiss();
      return;
    }
    if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(draw);
  }
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(draw);

  return {
    setProgress(pct, phase) {
      targetPct = Math.max(targetPct, Math.min(100, pct));
      stageEl.textContent = phase;
      syncBootLines(targetPct);
    },
    finish() {
      targetPct = 100;
      stageEl.textContent = 'OUTPOST-04 // SIGNAL LOCKED';
      syncBootLines(100);
      finishing = true;
      const waitMs = Math.max(80, MIN_MS - (nowFn() - t0)) + 260;
      if (failSafeTimer) clearTimeout(failSafeTimer);
      failSafeTimer = setTimeout(dismiss, waitMs);
    },
    abort() {
      done = true;
      cleanup();
    },
    dispose() {
      done = true;
      cleanup();
    },
  };
}
