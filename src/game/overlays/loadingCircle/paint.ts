/** Draws the loading circle: a ring that fills, the number, and one glitch after the other inside. */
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
const TICKS = 144;
const TURN = Math.PI * 2;

export interface CirclePicture {
  /** Seconds since the start. */
  readonly time: number;
  /** 0 to 100. */
  readonly percent: number;
  /** 0 closed, 1 fully open. */
  readonly open: number;
}

/** Same number for the same input: the circle needs no random source. */
function hash(a: number, b: number): number {
  let s = (Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b)) >>> 0;
  s = Math.imul(s ^ (s >>> 15), 0x7feb352d) >>> 0;
  return (s >>> 8) / 0xffffff;
}

const smooth = (x: number): number => x * x * (3 - 2 * x);

/** The glitches in their order. Neighbours differ. */
export function glitchAt(seed: number, index: number): OrbitalGlitchVariant {
  let previous: string | undefined;
  let variant = selectOrbitalGlitchVariant(seed, 0);
  for (let i = 1; i <= index; i++) {
    previous = variant.id;
    variant = selectOrbitalGlitchVariant(seed, i, previous);
  }
  return variant;
}

export function createCirclePainter(ctx: Paint2D, look: () => CircleLook) {
  const frame: OrbitalGlitchFrame = createOrbitalGlitchFrame();
  let index = -1;
  let variant = glitchAt(look().seed, 0);

  /** Silk lines and thin rings that turn with the glitch. */
  function weave(cx: number, cy: number, r: number, t: number, tone: string, calm: boolean): void {
    const spin = calm ? t * 0.1 : frame.angleRad * 0.35 + t * 0.35 * frame.direction;
    const unit = r / 300;
    for (let s = 0; s < 26; s++) {
      const f = s / 26;
      ctx.beginPath();
      for (let i = 0; i <= 56; i++) {
        const u = (i / 56) * TURN;
        const fold = Math.sin(u * 2 + f * 2 + t * 0.7) * 0.3 + Math.cos(u * 3 - t * 0.5 + f * 2.1) * 0.2;
        const x = r * (0.72 + fold * 0.8) * Math.cos(u + f * 0.5);
        const y = r * (0.5 - fold * 0.6) * Math.sin(u * 2 - f * 0.7 + t * 0.25);
        const a = spin + f * 0.35;
        const px = cx + x * Math.cos(a) - y * Math.sin(a);
        const py = cy + x * Math.sin(a) + y * Math.cos(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.globalAlpha = s % 9 === 4 ? 0.75 : 0.1 + 0.2 * Math.sin(f * Math.PI);
      ctx.strokeStyle = s % 9 === 4 ? tone : ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.lineWidth = Math.max(0.8, (s % 9 === 4 ? 1.6 : 0.9) * unit);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Copies a band of the picture to the side, as a torn signal does. */
  function tear(x: number, y: number, w: number, h: number, dx: number, dy = 0): void {
    if (w < 1 || h < 1) return;
    ctx.drawImage(ctx.canvas as CanvasImageSource, x, y, w, h, x + dx, y + dy, w, h);
  }

  function glitch(cx: number, cy: number, r: number, t: number, tone: string): void {
    const power = 0.35 + 0.65 * frame.glitchIntensity;
    const beat = Math.floor(t * 15);
    const left = Math.floor(cx - r);
    const top = Math.floor(cy - r);
    const d = Math.floor(r * 2);
    switch (variant.glitchProfile) {
      case 'distortion':
        for (let y = 0; y < d; y += 6)
          tear(left, top + y, d, 6, Math.sin(y * 0.035 + t * 9) * r * 0.09 * power);
        break;
      case 'slice_shear':
        for (let b = 0; b < 9; b++) {
          const h = d / 9;
          tear(left, top + b * h, d, h, (b % 2 ? 1 : -1) * r * (0.06 + 0.3 * hash(b, beat >> 2)) * power);
        }
        break;
      case 'jitter':
        tear(
          left,
          top,
          d,
          d,
          (hash(1, beat) - 0.5) * r * 0.22 * power,
          (hash(2, beat) - 0.5) * r * 0.22 * power,
        );
        break;
      case 'chromatic_split': {
        const shift = r * 0.07 * power;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = r * 0.02;
        const tones = [
          ORBITAL_GLITCH_PALETTE.crimsonPulse,
          ORBITAL_GLITCH_PALETTE.industrialCyan,
          ORBITAL_GLITCH_PALETTE.ultraviolet,
        ];
        tones.forEach((c, i) => {
          ctx.strokeStyle = c;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            const at = frame.angleRad * (k % 2 ? 1 : -1) + i * 0.12;
            ctx.arc(cx + (i - 1) * shift, cy, r * (0.35 + k * 0.17), at, at + TURN * 0.6);
            ctx.stroke();
          }
        });
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'block_quantize': {
        const cell = r * 0.2;
        for (let i = 0; i < 26; i++) {
          const x = left + Math.floor(hash(i, beat >> 1) * 10) * cell;
          const y = top + Math.floor(hash(i + 50, beat >> 1) * 10) * cell;
          tear(x, y, cell, cell, (hash(i, beat >> 2) - 0.5) * r * power, 0);
          if (i % 6 === 0) {
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = i % 12 ? tone : ORBITAL_GLITCH_PALETTE.voidBlack;
            ctx.fillRect(x, y, cell, cell * 0.5);
          }
        }
        break;
      }
      case 'noise':
        for (let i = 0; i < 220; i++) {
          ctx.globalAlpha = 0.25 + 0.6 * hash(i, beat + 9);
          ctx.fillStyle = i % 5 === 0 ? tone : ORBITAL_GLITCH_PALETTE.monochromeWhite;
          ctx.fillRect(
            left + hash(i, beat) * d,
            top + hash(i + 300, beat) * d,
            r * 0.1 * hash(i, 3),
            r * 0.007,
          );
        }
        break;
      case 'phosphor_persistence':
        for (let i = 0; i < 26; i++) {
          const a = frame.angleRad * 1.6 - frame.direction * i * 0.05;
          ctx.globalAlpha = (1 - i / 26) ** 2 * 0.55;
          ctx.fillStyle = tone;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, a, a + 0.055);
          ctx.fill();
        }
        break;
      case 'signal_dropout':
        for (let b = 0; b < 6; b++) {
          const y = top + hash(b, beat >> 2) * d;
          const h = d * (0.02 + 0.09 * hash(b + 9, beat >> 2)) * power;
          ctx.globalAlpha = 1;
          ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
          ctx.fillRect(left, y, d, h);
          ctx.fillStyle = tone;
          ctx.fillRect(left, y, d, Math.max(1, r * 0.006));
        }
        break;
    }
    ctx.globalAlpha = 1;
  }

  function ring(cx: number, cy: number, r: number, percent: number, tone: string, t: number, calm: boolean) {
    const done = (percent / 100) * TICKS;
    for (let i = 0; i < TICKS; i++) {
      const a = (i / TICKS) * TURN - Math.PI / 2;
      const lit = i < done;
      const head = lit && i > done - 5;
      // A few marks of the finished part stutter, so the ring is alive while a step takes long.
      const loose = !calm && lit && hash(i, Math.floor(t * 9)) > 0.965;
      const inner = r * (i % 12 === 0 ? 1.035 : 1.055);
      const outer = r * (head ? 1.19 : lit ? 1.13 : 1.085) + (loose ? r * 0.05 : 0);
      ctx.strokeStyle = lit
        ? head
          ? ORBITAL_GLITCH_PALETTE.monochromeWhite
          : tone
        : ORBITAL_GLITCH_PALETTE.monochromeWhite;
      ctx.globalAlpha = lit ? 1 : 0.2;
      ctx.lineWidth = Math.max(1, r * (lit ? 0.014 : 0.006));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TURN);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function number(cx: number, cy: number, r: number, percent: number): void {
    const text = String(Math.floor(Math.min(100, percent + 0.1))).padStart(3, '0');
    ctx.font = `200 ${Math.round(r * 0.42)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Dark ground behind the figures keeps them readable over every glitch.
    ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(cx - r * 0.46, cy - r * 0.23, r * 0.92, r * 0.46);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ORBITAL_GLITCH_PALETTE.monochromeWhite;
    if (!look().externalDigits) ctx.fillText(text, cx, cy + r * 0.02);
  }

  return {
    draw(w: number, h: number, picture: CirclePicture): void {
      const { seed, calm, still } = look();
      const t = still ? 0 : picture.time;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.27;
      const at = Math.floor(t / GLITCH_SECONDS);
      if (at !== index) {
        index = at;
        variant = glitchAt(seed, at % 64);
      }
      sampleOrbitalGlitchFrame(variant, (t / GLITCH_SECONDS) % 1, frame, false);
      const quiet = calm || still;
      const tone =
        variant.accentHex === ORBITAL_GLITCH_PALETTE.monochromeWhite
          ? ORBITAL_GLITCH_PALETTE.industrialCyan
          : variant.accentHex;

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
      ctx.fillRect(0, 0, w, h);

      const open = smooth(Math.max(0, Math.min(1, picture.open)));
      if (open < 0.55) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TURN);
        ctx.clip();
        weave(cx, cy, r, t, tone, quiet);
        if (!quiet) glitch(cx, cy, r, t, tone);
        ctx.restore();
        if (open === 0) number(cx, cy, r, picture.percent);
      }
      // The ring rides on the edge of the opening until it has left the picture.
      const reach = Math.hypot(w, h) / 2 / r + 0.25;
      ring(cx, cy, r * (1 + open * (reach - 1)), picture.percent, tone, t, quiet);
      if (open <= 0) return;
      const hole = r * reach * open;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * TURN;
        // The edge is torn in steps, as the glitches are.
        const torn = quiet ? 0 : (hash(i % 120, Math.floor(t * 20)) > 0.72 ? 0.07 : 0) * r * (1 - open);
        ctx.lineTo(cx + Math.cos(a) * (hole + torn), cy + Math.sin(a) * (hole + torn));
      }
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}
