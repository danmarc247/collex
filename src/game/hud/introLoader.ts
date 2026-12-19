/**
 * Abstract Swiss-Telemetry Boot Loader (ref-10, ref-11, ref-37).
 *
 * Plays immediately on page load with simple animated abstract primitives (ticking binary/hex
 * matrices, vertical barcode histograms, rotating 1px radar arcs, pulsing hex lattice, and an
 * oscilloscope wave) on a pure #000 canvas, then smoothly fades out to reveal the live 3D
 * Splintered-Web title sculpture once the engine is ready. Skipped in `?test=1`.
 */
import { BUILD_LABEL } from '../../build';

export interface IntroLoader {
  setProgress(pct: number, stage: string): void;
  finish(): void;
}

export function startIntroLoader(enabled: boolean): IntroLoader {
  if (!enabled || typeof document === 'undefined') {
    return { setProgress() {}, finish() {} };
  }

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
  document.body.append(root);

  const ctx = canvas.getContext('2d');
  let raf = 0;
  let targetPct = 8;
  let shownPct = 0;
  let done = false;
  let finishing = false;
  const t0 = performance.now();
  const MIN_MS = 1850;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
  };
  resize();
  window.addEventListener('resize', resize);

  function draw(now: number): void {
    if (done) return;
    const elapsed = (now - t0) * 0.001;
    shownPct += (targetPct - shownPct) * 0.14;
    if (finishing && targetPct >= 100) shownPct = Math.min(100, shownPct + 2.8);
    pctEl.textContent = `${String(Math.round(shownPct)).padStart(3, '0')}%`;

    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Subtle 4x3 Swiss data-matrix hairline grid (ref-11.png).
      ctx.strokeStyle = 'rgba(255,255,255,0.11)';
      ctx.lineWidth = 1;
      const cols = 4;
      const rows = 3;
      const cw = w / cols;
      const ch = h / rows;
      for (let i = 1; i < cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cw, 0);
        ctx.lineTo(i * cw, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * ch);
        ctx.lineTo(w, j * ch);
        ctx.stroke();
      }

      // Cell (0,0): Pulsing dot-matrix grid.
      for (let gy = 0; gy < 7; gy++) {
        for (let gx = 0; gx < 14; gx++) {
          const on = Math.sin(elapsed * 4.5 + gx * 0.7 + gy * 1.1) > -0.15;
          ctx.fillStyle = on ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.14)';
          ctx.fillRect(cw * 0.16 + gx * (cw * 0.05), ch * 0.24 + gy * (ch * 0.08), 5, 5);
        }
      }

      // Cell (1,0): Animated vertical barcode / frequency histogram.
      for (let i = 0; i < 24; i++) {
        const amp = (Math.sin(elapsed * 5.2 + i * 0.55) * 0.5 + 0.5) * (1 - i / 28);
        const bh = amp * ch * 0.56;
        ctx.fillStyle = i % 7 === 0 ? '#ff2442' : 'rgba(255,255,255,0.78)';
        ctx.fillRect(cw + cw * 0.14 + i * (cw * 0.03), ch * 0.78 - bh, 2, bh);
      }

      // Cell (2,0): Binary/hex ticking byte dump.
      ctx.font = `${Math.max(11, Math.floor(w * 0.011))}px "IBM Plex Mono", monospace`;
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      const tick = Math.floor(elapsed * 14);
      for (let r = 0; r < 4; r++) {
        const hex = ((tick * 2654435761 + r * 9137) >>> 0).toString(16).padStart(8, '0');
        ctx.fillText(
          `${hex.slice(0, 2)} ${hex.slice(2, 4)} ${hex.slice(4, 6)} ${hex.slice(6, 8)}`,
          cw * 2.18,
          ch * (0.34 + r * 0.14),
        );
      }

      // Cell (3,0): Oscilloscope wave (sine -> square -> triangle, ref-37.jpg).
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const x = cw * 3.12 + u * cw * 0.76;
        const y = ch * 0.5 + Math.sin(u * Math.PI * 6 + elapsed * 7) * ch * 0.22 * Math.sin(u * Math.PI);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Center cells (1..2, 1): Rotating 1px circular radar + concentric hex lattice (ref-10.png).
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = Math.min(cw, ch) * 0.62;
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating radar sweep + pinpoint dot.
      const ang = elapsed * 2.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * rad * 0.72, cy + Math.sin(ang) * rad * 0.72, 3, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing nested hexagons inside radar.
      for (let k = 1; k <= 3; k++) {
        const hr = rad * (0.22 * k + 0.06 * Math.sin(elapsed * 3 + k));
        ctx.strokeStyle = k === 2 ? 'rgba(255,36,66,0.55)' : 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3 + elapsed * 0.35 * (k % 2 === 0 ? -1 : 1);
          const hx = cx + Math.cos(a) * hr;
          const hy = cy + Math.sin(a) * hr;
          if (s === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // Bottom-left & bottom-right animated stepped bars (ref-11.png).
      for (let i = 0; i < 16; i++) {
        const bw = ((Math.sin(elapsed * 3.8 + i * 0.6) * 0.5 + 0.5) * 0.7 + 0.1) * cw * 0.72;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(cw * 0.14, ch * 2.18 + i * (ch * 0.038), bw, 2);
      }
      // Bottom-right radiating star rays.
      const sx = cw * 3.5;
      const sy = ch * 2.5;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + elapsed * 0.9;
        const len = (0.15 + 0.25 * (Math.sin(elapsed * 4 + i) * 0.5 + 0.5)) * Math.min(cw, ch);
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
        ctx.stroke();
      }
    }

    if (finishing && now - t0 >= MIN_MS && shownPct >= 99.5) {
      done = true;
      window.removeEventListener('resize', resize);
      root.classList.add('is-fading');
      setTimeout(() => root.remove(), 750);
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
      if (done) cancelAnimationFrame(raf);
    },
  };
}
