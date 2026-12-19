/**
 * Generative Moiré Silk-Ribbon & Astrolabe Boot Loader (ref-10, ref-25, ref-34).
 *
 * Ultra-cheap (<2ms/frame 2D canvas) yet visually intricate generative art sequence:
 *  - 48 layered translucent gossamer silk-line Lissajous/cubic ribbons folding in 3D projection (ref-34)
 *  - Concentric hairline astrolabe triangulation rings & orbital pinpoint nodes (ref-10, ref-25)
 *  - Minimal Swiss tabular counter fading smoothly into the live 3D Splintered-Web title screen.
 * Skipped in `?test=1`.
 */
import { BUILD_LABEL } from '../../build';

export interface IntroLoader {
  setProgress(pct: number, stage: string): void;
  finish(): void;
  abort(): void;
}

export function startIntroLoader(enabled: boolean): IntroLoader {
  if (!enabled || typeof document === 'undefined') {
    return { setProgress() {}, finish() {}, abort() {} };
  }
  // Remove any stale loader from a prior HMR reload.
  for (const old of document.querySelectorAll('.intro-loader')) old.remove();

  const root = document.createElement('div');
  root.className = 'intro-loader';
  root.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  canvas.className = 'intro-loader-canvas';
  const info = document.createElement('div');
  info.className = 'intro-loader-meta';
  const pctEl = document.createElement('span');
  pctEl.className = 'intro-loader-pct';
  pctEl.textContent = '000%';
  const stageEl = document.createElement('span');
  stageEl.className = 'intro-loader-stage';
  stageEl.textContent = `INIT // ${BUILD_LABEL.toUpperCase()}`;
  info.append(pctEl, stageEl);
  root.append(canvas, info);
  document.body.classList.add('intro-active');
  document.body.append(root);

  const ctx = canvas.getContext('2d');
  let raf = 0;
  let targetPct = 8;
  let shownPct = 0;
  let done = false;
  let finishing = false;
  const t0 = performance.now();
  const MIN_MS = 1450;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
  };
  resize();
  window.addEventListener('resize', resize);

  let failSafeTimer: ReturnType<typeof setTimeout> | null = null;

  function dismiss(): void {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    if (failSafeTimer) clearTimeout(failSafeTimer);
    window.removeEventListener('resize', resize);
    root.classList.add('is-fading');
    // Stage 1: background fades in as loader dissolves; Stage 2: logo; Stage 3: menu.
    document.body.classList.remove('intro-active');
    document.body.classList.add('intro-reveal');
    setTimeout(() => root.remove(), 460);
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

      // Organic logarithmic fade-in and graceful rotation of the entire composition.
      const fadeIn = 1 - Math.exp(-t * 4.2);
      const canvasRot = Math.log1p(t * 2.4) * 0.42 + t * 0.12;
      const canvasScale = 0.92 + 0.08 * fadeIn;
      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.translate(cx, cy);
      ctx.rotate(canvasRot);
      ctx.scale(canvasScale, canvasScale);
      ctx.translate(-cx, -cy);

      // 1. Concentric hairline astrolabe rings & radial triangulation ticks (ref-10, ref-25).
      ctx.lineWidth = 0.85;
      for (let k = 1; k <= 4; k++) {
        const rk = R * (0.34 * k);
        ctx.strokeStyle = k === 3 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(cx, cy, rk, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle cardinal axis hairlines.
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // 2. Gossamer moiré silk-line ribbon bundle (ref-34.jpg): 44 parallel curves folding fluidly.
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
          // Gentle 2D rotation for depth feel.
          const rot = t * 0.14 + sf * 0.22;
          const px = cx + rx * Math.cos(rot) - ry * Math.sin(rot);
          const py = cy + rx * Math.sin(rot) + ry * Math.cos(rot);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 3. Orbiting triangulation chords & pinpoint celestial nodes (ref-10, ref-25).
      const nodes: [number, number][] = [];
      for (let n = 0; n < 7; n++) {
        const a = t * (0.28 + n * 0.07) * (n % 2 === 0 ? 1 : -1) + n * 0.9;
        const rn = R * (0.52 + (n % 3) * 0.26);
        const nx = cx + Math.cos(a) * rn;
        const ny = cy + Math.sin(a) * rn;
        nodes.push([nx, ny]);
        // Short orbital arc trail.
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(cx, cy, rn, a - 0.26, a);
        ctx.stroke();
        // Glowing pinpoint head.
        ctx.fillStyle = n === 0 ? '#ff2442' : '#ffffff';
        ctx.beginPath();
        ctx.arc(nx, ny, n === 0 ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fine triangulation web linking adjacent orbital nodes.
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
    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    setProgress(pct, stage) {
      targetPct = Math.max(targetPct, Math.min(100, pct));
      stageEl.textContent = stage;
    },
    finish() {
      targetPct = 100;
      stageEl.textContent = 'SECTOR ZERO // SIGNAL LOCKED';
      finishing = true;
      // Hard failsafe so the loader NEVER hangs even if rAF is throttled in a background tab.
      const waitMs = Math.max(80, MIN_MS - (performance.now() - t0)) + 260;
      if (failSafeTimer) clearTimeout(failSafeTimer);
      failSafeTimer = setTimeout(dismiss, waitMs);
    },
    abort() {
      dismiss();
    },
  };
}
