/** The original Outpost-04 orbital drawing, on the loading worker's clock. */

import { calmGlitchFrame } from '../../../engine/calmGlitch';
import {
  createOrbitalGlitchFrame,
  ORBITAL_GLITCH_PALETTE,
  type OrbitalGlitchFrame,
  type OrbitalGlitchVariant,
  sampleOrbitalGlitchFrame,
  selectOrbitalGlitchVariant,
} from '../../../engine/orbitalGlitchVariants';
import type { CircleLook } from './messages';
export type Paint2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** How long one glitch stays before the next takes over. */
export const GLITCH_SECONDS = 1.15;
/** How long the circle takes to open onto the game. */
export const OPEN_SECONDS = 0.85;
export interface CirclePicture {
  /** Seconds since the start. */
  readonly time: number;
  /** 0 to 100. */
  readonly percent: number;
  /** 0 closed, 1 fully open. */
  readonly open: number;
}

export function glitchAt(seed: number, index: number, previous?: string): OrbitalGlitchVariant {
  return selectOrbitalGlitchVariant(seed, index, previous);
}

function clampAlpha(alpha: number): number {
  return Math.max(0, Math.min(1, alpha));
}

function readAlpha(ctx: Paint2D): number {
  return typeof ctx.globalAlpha === 'number' && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
}

function renderOrbitalGlitchProfile(
  ctx: Paint2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  R: number,
  t: number,
  variant: OrbitalGlitchVariant,
  frame: OrbitalGlitchFrame,
  accentHex: string,
): void {
  const intensity = frame.glitchIntensity;
  if (intensity <= 0.002) return;
  const baseAlpha = readAlpha(ctx);

  switch (variant.glitchProfile) {
    case 'distortion': {
      const warpAmp = R * 0.09 * intensity;
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.22 + 0.38 * intensity);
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
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.3 + 0.45 * intensity);
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, R * (0.62 + 0.22 * frame.radiusNorm), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.18 + 0.25 * intensity);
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
      const accentAlpha = baseAlpha * clampAlpha(0.28 * frame.noiseAmp);
      const whiteAlpha = baseAlpha * clampAlpha(0.18 * frame.noiseAmp);
      for (let i = 0; i < count; i++) {
        let s = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(stepHash + 7, 0x85ebca6b)) >>> 0;
        s ^= s >>> 15;
        s = Math.imul(s, 0x7feb352d) >>> 0;
        const rx = ((s & 0xffff) / 65535) * w;
        const ry = (((s >>> 16) & 0xffff) / 65535) * h;
        const tickW = 4 + ((s >>> 8) & 31) * (0.4 + frame.noiseAmp);
        if (i % 4 === 0) {
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = accentAlpha;
        } else {
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
          ctx.globalAlpha = whiteAlpha;
        }
        ctx.fillRect(rx, ry, tickW, 1.2);
      }
      break;
    }
    case 'slice_shear': {
      const bands = 7;
      const bandH = Math.max(4, Math.floor(h / 26));
      const accentAlpha = baseAlpha * clampAlpha(0.14 * intensity);
      const whiteAlpha = baseAlpha * clampAlpha(0.22 * intensity);
      for (let b = 0; b < bands; b++) {
        const yFrac = 0.14 + (b / (bands - 1)) * 0.72;
        const sy = Math.floor(h * yFrac);
        const dirSign = b % 2 === 0 ? 1 : -1;
        const shift = frame.shearOffset * R * 0.28 * dirSign;
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = accentAlpha;
        ctx.fillRect(cx - R * 1.15 + shift, sy, R * 2.3, bandH * 0.35);
        ctx.fillStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
        ctx.globalAlpha = whiteAlpha;
        ctx.fillRect(cx - R * 0.85 - shift * 0.6, sy + 2, R * 1.7, 1);
      }
      break;
    }
    case 'chromatic_split': {
      const delta = frame.chromaShift * R * 0.085;
      const rRing = R * (0.54 + 0.32 * frame.radiusNorm);
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.crimsonPulse;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.42 * intensity);
      ctx.beginPath();
      ctx.arc(cx - delta, cy - delta * 0.35, rRing, frame.angleRad, frame.angleRad + Math.PI * 1.55);
      ctx.stroke();

      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.industrialCyan;
      ctx.beginPath();
      ctx.arc(cx + delta, cy + delta * 0.35, rRing, frame.angleRad + 0.45, frame.angleRad + Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.ultraviolet;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.34 * intensity);
      ctx.beginPath();
      ctx.arc(cx, cy - delta * 0.7, rRing * 0.82, -frame.angleRad, -frame.angleRad + Math.PI * 1.4);
      ctx.stroke();
      break;
    }
    case 'block_quantize': {
      const cell = Math.max(10, Math.floor(R * 0.14));
      const sectors = 12;
      const orbitR = R * (0.48 + 0.46 * frame.radiusNorm);
      const accentAlpha = baseAlpha * clampAlpha(0.28 * intensity);
      const whiteAlpha = baseAlpha * clampAlpha(0.14 * intensity);
      for (let i = 0; i < sectors; i++) {
        const a = frame.angleRad + (i / sectors) * Math.PI * 2;
        const gx = Math.round((cx + Math.cos(a) * orbitR) / cell) * cell;
        const gy = Math.round((cy + Math.sin(a) * orbitR) / cell) * cell;
        if (i % 3 === 0) {
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = accentAlpha;
        } else {
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
          ctx.globalAlpha = whiteAlpha;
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
        ctx.globalAlpha = baseAlpha * clampAlpha(0.45 * frac * intensity);
        ctx.beginPath();
        ctx.arc(cx, cy, sweepR * (0.94 + i * 0.018), Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();
      }
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.globalAlpha = baseAlpha * clampAlpha(0.55 * intensity);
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
        const accentAlpha = baseAlpha * clampAlpha(0.5 * frame.dropoutMask);
        for (let b = 0; b < barCount; b++) {
          const by = Math.floor(h * (0.18 + b * 0.21 + 0.03 * Math.sin(t * 19 + b)));
          const bh = Math.max(3, Math.floor(h * 0.025 * frame.dropoutMask));
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
          ctx.globalAlpha = baseAlpha;
          ctx.fillRect(0, by, w, bh);
          ctx.fillStyle = accentHex;
          ctx.globalAlpha = accentAlpha;
          ctx.fillRect(cx - R * 1.1, by, R * 2.2, 1);
        }
      }
      break;
    }
  }
  ctx.globalAlpha = baseAlpha;
}

export function createCirclePainter(ctx: Paint2D, look: () => CircleLook) {
  const seed = look().seed;
  const path = look().holdAtFull ? 1 + (seed % 3) : 0;
  const variant = glitchAt(seed, 0);
  let profile = variant;
  let index = 0;
  const pulse = createOrbitalGlitchFrame();
  const accentHex = variant.accentHex;
  const glitchFrame = createOrbitalGlitchFrame();
  const nodeX = new Float64Array(7);
  const nodeY = new Float64Array(7);

  return {
    draw(w: number, h: number, picture: CirclePicture) {
      const { still, calm } = look();
      const t = still ? 1.8 : picture.time;
      // Let the glitch change independently, keeping the underlying orbit continuous.
      const next = Math.floor(t / GLITCH_SECONDS);
      if (!still && next !== index) {
        profile = glitchAt(seed, next, profile.id);
        index = next;
      }
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.36;

      const tNorm = Math.min(1, t / 1.8);
      sampleOrbitalGlitchFrame(variant, tNorm, glitchFrame, false);
      if (still || calm) calmGlitchFrame(glitchFrame);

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
        if (k === 3) {
          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = fadeIn * 0.28;
        } else {
          ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
          ctx.globalAlpha = fadeIn * 0.1;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, rk, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.globalAlpha = fadeIn * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // 1b. Logarithmic CW/CCW orbital spiral arc converging inward with radial decay.
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = fadeIn * clampAlpha(0.24 + 0.36 * glitchFrame.glitchIntensity);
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
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
      for (let s = 0; s < strands; s++) {
        const sf = s / strands;
        const phase = sf * 1.45 + t * 0.55 * glitchFrame.direction;
        const alpha = (0.06 + 0.18 * Math.sin(sf * Math.PI)) * (0.75 + 0.25 * Math.sin(t * 1.3 + sf * 4));
        if (s === 16) {
          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = fadeIn * 0.44;
        } else {
          if (s === 17) ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
          ctx.globalAlpha = fadeIn * clampAlpha(alpha);
        }
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = (i / segs) * Math.PI * 2;
          const wobble =
            Math.sin(u * 2 + phase * 1.3) * 0.32 +
            Math.cos(u * 3 - t * 0.7 * glitchFrame.direction + sf * 2.1) * 0.22;
          let rx = R * (0.82 + wobble) * Math.cos(u + sf * 0.42) + Math.sin(u * 3 + phase) * R * 0.18;
          let ry =
            R * (0.58 - wobble * 0.7) * Math.sin(u * 2 - sf * 0.65 + t * 0.28) +
            Math.cos(u - phase) * R * 0.24;
          if (path === 1) {
            // A pair of lobes trading places around the central axis.
            rx = R * 0.94 * Math.sin(2 * u + phase * 0.55);
            ry = R * 0.76 * Math.sin(3 * u - phase * 0.4);
          } else if (path === 2) {
            // A breathing, five-lobed iris with a hollow centre.
            const radius = R * (0.66 + 0.23 * Math.cos(5 * u + phase) + 0.14 * Math.sin(phase + sf * 3));
            rx = radius * Math.cos(u);
            ry = radius * Math.sin(u);
          } else if (path === 3) {
            // Tilted elliptical orbits forming a moving spindle.
            rx = R * Math.cos(u) * (0.74 + sf * 0.32);
            ry = R * Math.sin(u) * Math.cos(phase + sf * 1.9) * 0.78;
          }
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
        ctx.strokeStyle = n === 1 ? accentHex : ORBITAL_GLITCH_PALETTE.monochromeWhite;
        ctx.globalAlpha = fadeIn * (n === 1 ? 0.48 : 0.42);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(cx, cy, rn, a - 0.26, a);
        ctx.stroke();
        ctx.globalAlpha = fadeIn;
        ctx.fillStyle =
          n === 0
            ? ORBITAL_GLITCH_PALETTE.crimsonPulse
            : n === 1
              ? accentHex
              : ORBITAL_GLITCH_PALETTE.monochromeWhite;
        ctx.beginPath();
        ctx.arc(nx, ny, n === 0 ? 2.6 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.globalAlpha = fadeIn * 0.14;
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
      if (!still && !calm) {
        sampleOrbitalGlitchFrame(profile, t / GLITCH_SECONDS - index, pulse, false);
        renderOrbitalGlitchProfile(ctx, w, h, cx, cy, R, t, profile, pulse, accentHex);
      }
    },
  };
}
