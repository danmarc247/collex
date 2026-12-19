/**
 * Generative Moiré Silk-Ribbon & Astrolabe Boot Loader for Outpost-04 (Projection Sanctuary).
 *
 * Ultra-cheap (<2ms/frame 2D canvas) generative telemetry sequence:
 *  - Stark #000000 matte void framing with 1px architectural hairlines (#3A3D45)
 *  - Crisp Bodoni Moda COLLEX display mark + gritty IBM Plex Mono Outpost-04 telemetry boot lines
 *  - 44 gossamer moiré hairline strands + concentric triangulation rings (matte monochrome; zero glow)
 *  - Smooth logarithmic GSAP reveals (`expo.out`), immediately skipped under `?test=1` or `prefers-reduced-motion`.
 */
import { BUILD_LABEL } from '../../build';
import { animateTitleScreen } from '../../engine/gsapUi';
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

export function startIntroLoader(enabled: boolean): IntroLoader {
  if (typeof document !== 'undefined') {
    for (const old of document.querySelectorAll('.intro-loader')) old.remove();
    document.body?.classList?.remove('intro-active');
  }

  if (!enabled || shouldSkipIntro()) {
    return { setProgress() {}, finish() {}, abort() {}, dispose() {} };
  }

  const root = document.createElement('div');
  root.className = 'intro-loader';
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('data-testid', 'intro-loader');
  applyStyles(root, {
    background: '#000000',
    color: '#F5F5F7',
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

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Smooth logarithmic fade-in and controlled rotation of the telemetry geometry.
      const fadeIn = 1 - Math.exp(-t * 4.2);
      const canvasRot = Math.log1p(t * 2.4) * 0.42 + t * 0.12;
      const canvasScale = 0.92 + 0.08 * fadeIn;
      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.translate(cx, cy);
      ctx.rotate(canvasRot);
      ctx.scale(canvasScale, canvasScale);
      ctx.translate(-cx, -cy);

      // 1. Concentric hairline astrolabe rings & radial triangulation ticks.
      ctx.lineWidth = 0.85;
      for (let k = 1; k <= 4; k++) {
        const rk = R * (0.34 * k);
        ctx.strokeStyle = k === 3 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(cx, cy, rk, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // 2. Gossamer moiré silk-line ribbon bundle: 44 parallel curves folding fluidly.
      const strands = 44;
      const segs = 48;
      ctx.lineWidth = 0.75;
      for (let s = 0; s < strands; s++) {
        const sf = s / strands;
        const phase = sf * 1.45 + t * 0.55;
        const alpha = (0.06 + 0.18 * Math.sin(sf * Math.PI)) * (0.75 + 0.25 * Math.sin(t * 1.3 + sf * 4));
        ctx.strokeStyle = s === 22 ? 'rgba(255, 36, 66, 0.42)' : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = (i / segs) * Math.PI * 2;
          const wobble = Math.sin(u * 2 + phase * 1.3) * 0.32 + Math.cos(u * 3 - t * 0.7 + sf * 2.1) * 0.22;
          const rx = R * (0.82 + wobble) * Math.cos(u + sf * 0.42) + Math.sin(u * 3 + phase) * R * 0.18;
          const ry =
            R * (0.58 - wobble * 0.7) * Math.sin(u * 2 - sf * 0.65 + t * 0.28) +
            Math.cos(u - phase) * R * 0.24;
          const rot = t * 0.14 + sf * 0.22;
          const px = cx + rx * Math.cos(rot) - ry * Math.sin(rot);
          const py = cy + rx * Math.sin(rot) + ry * Math.cos(rot);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 3. Orbiting triangulation chords & crisp pinpoint telemetry nodes.
      const nodes: [number, number][] = [];
      for (let n = 0; n < 7; n++) {
        const a = t * (0.28 + n * 0.07) * (n % 2 === 0 ? 1 : -1) + n * 0.9;
        const rn = R * (0.52 + (n % 3) * 0.26);
        const nx = cx + Math.cos(a) * rn;
        const ny = cy + Math.sin(a) * rn;
        nodes.push([nx, ny]);
        ctx.strokeStyle = n === 1 ? 'rgba(24, 224, 208, 0.42)' : 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(cx, cy, rn, a - 0.26, a);
        ctx.stroke();
        // Crisp high-contrast telemetry pinpoint.
        ctx.fillStyle = n === 0 ? '#ff2442' : n === 1 ? '#18e0d0' : '#ffffff';
        ctx.beginPath();
        ctx.arc(nx, ny, n === 0 ? 2.6 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 0.65;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i] as [number, number];
        const b = nodes[(i + 2) % nodes.length] as [number, number];
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      ctx.restore();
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
