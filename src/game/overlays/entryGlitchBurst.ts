/**
 * Brief, randomized arrival glitch burst deck layered over the orbital overlay on place entry.
 *
 * Uses only approved palette hex values and zero per-frame heap allocations.
 * Snaps in on arrival and decays cleanly to zero within 170-310 ms so gameplay is never obscured.
 */
import { ORBITAL_GLITCH_PALETTE, type OrbitalGlitchAccentHex } from '../../engine/orbitalGlitchVariants';

export type EntryGlitchEffectKind =
  | 'rgb_tear_bands'
  | 'vhs_tracking_bar'
  | 'datamosh_blocks'
  | 'crt_degauss_pulse'
  | 'interlace_comb'
  | 'signal_hash_burst'
  | 'frame_stutter_ghost'
  | 'scanline_shutter'
  | 'sync_bar_flicker'
  | 'edge_chroma_flash';

export const ENTRY_GLITCH_EFFECTS: readonly EntryGlitchEffectKind[] = [
  'rgb_tear_bands',
  'vhs_tracking_bar',
  'datamosh_blocks',
  'crt_degauss_pulse',
  'interlace_comb',
  'signal_hash_burst',
  'frame_stutter_ghost',
  'scanline_shutter',
  'sync_bar_flicker',
  'edge_chroma_flash',
] as const;

export const ENTRY_BURST_MIN_MS = 170;
export const ENTRY_BURST_MAX_MS = 310;
const TAU = Math.PI * 2;

export interface EntryGlitchBurstState {
  seed: number;
  durationMs: number;
  count: number;
  effects: [EntryGlitchEffectKind, EntryGlitchEffectKind, EntryGlitchEffectKind];
  signature: string;
}

function mix32(n: number): number {
  let x = n >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}

function unit(seed: number, salt: number): number {
  return (mix32(seed ^ Math.imul(salt + 1, 0x9e3779b1)) & 0xffff) / 65535;
}

export function createEntryGlitchBurst(): EntryGlitchBurstState {
  return {
    seed: 0,
    durationMs: ENTRY_BURST_MIN_MS,
    count: 2,
    effects: ['rgb_tear_bands', 'vhs_tracking_bar', 'datamosh_blocks'],
    signature: '',
  };
}

/**
 * Rolls 2 or 3 distinct brief micro-glitch effects into `out` without repeating `out.signature`
 * back-to-back. Total burst length is always capped at `min(overlayDurationMs, ENTRY_BURST_MAX_MS)`.
 */
export function rollEntryGlitchBurst(
  out: EntryGlitchBurstState,
  seed: number,
  index: number,
  overlayDurationMs: number,
): EntryGlitchBurstState {
  const prevSig = out.signature;
  const total = ENTRY_GLITCH_EFFECTS.length;
  let chosenSeed = 0;
  let count = 2;
  let i0 = 0;
  let i1 = 1;
  let i2 = 2;
  let sig = '';

  for (let attempt = 0; attempt < 8; attempt++) {
    chosenSeed = mix32((seed | 0) ^ Math.imul((index | 0) + 17 + attempt * 13, 0x85ebca6b));
    count = (chosenSeed & 1) === 0 ? 2 : 3;
    i0 = chosenSeed % total;
    const step1 = 1 + ((chosenSeed >>> 5) % (total - 1));
    i1 = (i0 + step1) % total;
    let cand2 = (i1 + 1 + ((chosenSeed >>> 11) % (total - 2))) % total;
    if (cand2 === i0) cand2 = (cand2 + 1) % total;
    i2 = cand2;
    const e0 = ENTRY_GLITCH_EFFECTS[i0] as EntryGlitchEffectKind;
    const e1 = ENTRY_GLITCH_EFFECTS[i1] as EntryGlitchEffectKind;
    const e2 = ENTRY_GLITCH_EFFECTS[i2] as EntryGlitchEffectKind;
    sig = count === 2 ? `${e0},${e1}` : `${e0},${e1},${e2}`;
    if (sig !== prevSig) break;
  }

  const span = ENTRY_BURST_MAX_MS - ENTRY_BURST_MIN_MS;
  const rawDuration = ENTRY_BURST_MIN_MS + Math.round(unit(chosenSeed, 91) * span);
  out.seed = chosenSeed;
  out.durationMs = Math.max(16, Math.min(overlayDurationMs, rawDuration));
  out.count = count;
  out.effects[0] = ENTRY_GLITCH_EFFECTS[i0] as EntryGlitchEffectKind;
  out.effects[1] = ENTRY_GLITCH_EFFECTS[i1] as EntryGlitchEffectKind;
  out.effects[2] = ENTRY_GLITCH_EFFECTS[i2] as EntryGlitchEffectKind;
  out.signature = sig;
  return out;
}

function drawEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  env: number,
  seed: number,
  accent: OrbitalGlitchAccentHex,
  effect: EntryGlitchEffectKind,
): void {
  const white = ORBITAL_GLITCH_PALETTE.monochromeWhite;
  const black = ORBITAL_GLITCH_PALETTE.voidBlack;
  const cyan = ORBITAL_GLITCH_PALETTE.industrialCyan;
  const crimson = ORBITAL_GLITCH_PALETTE.crimsonPulse;
  const violet = ORBITAL_GLITCH_PALETTE.ultraviolet;
  const amber = ORBITAL_GLITCH_PALETTE.sodiumAmber;
  const step = Math.floor(u * 6);
  const fSeed = mix32(seed ^ Math.imul(step + 3, 0x27d4eb2d));

  switch (effect) {
    case 'rgb_tear_bands': {
      const bands = 3 + (seed % 3);
      for (let i = 0; i < bands; i++) {
        const y = Math.floor(unit(fSeed, i * 4) * h * 0.88 + h * 0.06);
        const bh = Math.max(2, Math.floor((0.008 + unit(fSeed, i * 4 + 1) * 0.022) * h));
        const shift = (unit(fSeed, i * 4 + 2) * 2 - 1) * w * 0.045 * env;
        const bw = w * (0.28 + unit(fSeed, i * 4 + 3) * 0.56);
        const bx = (w - bw) * unit(fSeed, i * 4 + 5);
        ctx.fillStyle = crimson;
        ctx.globalAlpha = 0.24 * env;
        ctx.fillRect(bx - shift, y, bw, bh);
        ctx.fillStyle = cyan;
        ctx.globalAlpha = 0.24 * env;
        ctx.fillRect(bx + shift, y + 1, bw, bh);
        ctx.fillStyle = white;
        ctx.globalAlpha = 0.3 * env;
        ctx.fillRect(bx, y + Math.floor(bh * 0.5), bw, 1);
      }
      break;
    }
    case 'vhs_tracking_bar': {
      const dir = (seed & 2) === 0 ? 1 : -1;
      const y = dir > 0 ? u * h : (1 - u) * h;
      const bh = Math.max(6, Math.floor(h * 0.032 * (0.4 + 0.6 * env)));
      ctx.fillStyle = black;
      ctx.globalAlpha = 0.48 * env;
      ctx.fillRect(0, y - bh * 0.5, w, bh);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.42 * env;
      ctx.fillRect(0, y - bh * 0.5, w, 1.5);
      ctx.fillStyle = white;
      ctx.globalAlpha = 0.34 * env;
      for (let i = 0; i < 10; i++) {
        const tx = unit(fSeed, 20 + i) * w;
        const tw = 6 + unit(fSeed, 40 + i) * 38;
        ctx.fillRect(tx, y - bh * 0.35 + (i % 3) * 3, tw, 1.2);
      }
      break;
    }
    case 'datamosh_blocks': {
      const count = 8 + (seed % 5);
      for (let i = 0; i < count; i++) {
        const bw = Math.max(12, Math.floor(w * (0.025 + unit(fSeed, i * 5) * 0.075)));
        const bh = Math.max(6, Math.floor(h * (0.015 + unit(fSeed, i * 5 + 1) * 0.045)));
        const bx = Math.floor(unit(fSeed, i * 5 + 2) * (w - bw));
        const by = Math.floor(unit(fSeed, i * 5 + 3) * (h - bh));
        ctx.fillStyle = i % 3 === 0 ? black : i % 3 === 1 ? accent : white;
        ctx.globalAlpha = (i % 3 === 0 ? 0.52 : 0.22) * env;
        ctx.fillRect(bx, by, bw, bh);
      }
      break;
    }
    case 'crt_degauss_pulse': {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * (0.42 - u * 0.16);
      const sep = Math.min(w, h) * 0.014 * env;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = crimson;
      ctx.globalAlpha = 0.42 * env;
      ctx.beginPath();
      ctx.arc(cx - sep, cy, maxR, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = cyan;
      ctx.globalAlpha = 0.42 * env;
      ctx.beginPath();
      ctx.arc(cx + sep, cy, maxR * 0.985, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = violet;
      ctx.globalAlpha = 0.32 * env;
      ctx.beginPath();
      ctx.arc(cx, cy - sep * 0.6, maxR * 0.96, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'interlace_comb': {
      const strips = 14;
      const gap = Math.max(6, Math.floor(h / strips));
      for (let i = 0; i < strips; i++) {
        const y = i * gap + (step % 2) * 3;
        const leftSide = (i + step) % 2 === 0;
        const len = w * (0.08 + unit(fSeed, 60 + i) * 0.18) * env;
        ctx.fillStyle = i % 3 === 0 ? accent : white;
        ctx.globalAlpha = 0.26 * env;
        ctx.fillRect(leftSide ? 0 : w - len, y, len, 1.5);
      }
      break;
    }
    case 'signal_hash_burst': {
      const bands = 2 + (seed % 2);
      for (let b = 0; b < bands; b++) {
        const by = h * (0.15 + unit(seed, 70 + b) * 0.7);
        for (let i = 0; i < 18; i++) {
          const rx = unit(fSeed, b * 24 + i) * w;
          const ry = by + (unit(fSeed, b * 24 + i + 100) - 0.5) * h * 0.09;
          const rw = 3 + unit(fSeed, b * 24 + i + 200) * 18;
          ctx.fillStyle = i % 5 === 0 ? accent : i % 4 === 0 ? amber : white;
          ctx.globalAlpha = 0.28 * env;
          ctx.fillRect(rx, ry, rw, 1.4);
        }
      }
      break;
    }
    case 'frame_stutter_ghost': {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const halfW = w * 0.18;
      const halfH = h * 0.16;
      const snap = (3 - Math.min(3, Math.floor(u * 4))) / 3;
      const ox = (unit(seed, 81) * 2 - 1) * w * 0.05 * snap;
      const oy = (unit(seed, 82) * 2 - 1) * h * 0.04 * snap;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.36 * env;
      ctx.beginPath();
      ctx.moveTo(cx + ox - halfW, cy + oy - halfH);
      ctx.lineTo(cx + ox + halfW, cy + oy - halfH);
      ctx.lineTo(cx + ox + halfW, cy + oy + halfH);
      ctx.lineTo(cx + ox - halfW, cy + oy + halfH);
      ctx.lineTo(cx + ox - halfW, cy + oy - halfH);
      ctx.stroke();
      ctx.strokeStyle = white;
      ctx.globalAlpha = 0.22 * env;
      ctx.beginPath();
      ctx.moveTo(cx - ox - halfW * 0.65, cy - oy);
      ctx.lineTo(cx - ox + halfW * 0.65, cy - oy);
      ctx.stroke();
      break;
    }
    case 'scanline_shutter': {
      const slits = 4;
      for (let i = 0; i < slits; i++) {
        const y = Math.floor(h * (0.12 + (i / slits) * 0.78 + (unit(seed, 110 + i) - 0.5) * 0.08));
        const sh = Math.max(2, Math.floor(h * 0.018 * env));
        ctx.fillStyle = black;
        ctx.globalAlpha = 0.62 * env;
        ctx.fillRect(0, y, w, sh);
        ctx.fillStyle = white;
        ctx.globalAlpha = 0.3 * env;
        ctx.fillRect(0, y + sh, w, 1);
      }
      break;
    }
    case 'sync_bar_flicker': {
      const padX = Math.floor(w * 0.04);
      const padY = Math.floor(h * 0.05);
      const topRight = (seed & 4) !== 0;
      const baseX = topRight ? w - padX - 96 : padX;
      for (let i = 0; i < 6; i++) {
        const active = ((fSeed >>> i) & 1) === 1;
        if (!active) continue;
        const bw = 18 + Math.floor(unit(fSeed, 130 + i) * 76);
        ctx.fillStyle = i % 2 === 0 ? accent : white;
        ctx.globalAlpha = 0.42 * env;
        ctx.fillRect(baseX, padY + i * 6, bw, 2.5);
      }
      break;
    }
    case 'edge_chroma_flash': {
      const stripW = Math.max(4, Math.floor(w * 0.022 * env));
      ctx.fillStyle = crimson;
      ctx.globalAlpha = 0.34 * env;
      ctx.fillRect(0, 0, stripW, h);
      ctx.fillStyle = cyan;
      ctx.globalAlpha = 0.34 * env;
      ctx.fillRect(w - stripW, 0, stripW, h);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.2 * env;
      ctx.fillRect(stripW, 0, Math.max(2, Math.floor(stripW * 0.35)), h);
      ctx.fillRect(
        w - stripW - Math.max(2, Math.floor(stripW * 0.35)),
        0,
        Math.max(2, Math.floor(stripW * 0.35)),
        h,
      );
      break;
    }
  }
}

/** Renders the active brief burst onto `ctx` while `elapsedMs < burst.durationMs`. Zero allocations. */
export function renderEntryGlitchBurst(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedMs: number,
  accent: OrbitalGlitchAccentHex,
  burst: EntryGlitchBurstState,
): void {
  if (elapsedMs < 0 || elapsedMs >= burst.durationMs || burst.durationMs <= 0) return;
  const u = Math.min(1, elapsedMs / burst.durationMs);
  // Hold long enough to read through the orbital fade-in, then resolve in one pass.
  const decay = Math.max(0, (u - 0.21) / 0.79);
  const env = 0.74 * (1 - decay * decay * (3 - 2 * decay));
  if (env <= 0.004) return;
  ctx.save();
  // Two broken scan fronts travel out from the centre. Stable teeth, no frame noise.
  const reach = h * 0.5 * (1 - (1 - u) ** 3);
  const pitch = w / 32;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 32; i++) {
      const gap = unit(burst.seed, i + 37 * side);
      const y = Math.round(h * 0.5 + side * (reach - gap * env * h * 0.06));
      ctx.fillStyle = ORBITAL_GLITCH_PALETTE.voidBlack;
      ctx.globalAlpha = env * 0.34;
      ctx.fillRect(i * pitch, y, pitch, side * h * 0.07 * gap);
      if (gap < 0.44) continue;
      ctx.globalAlpha = env * gap;
      ctx.fillStyle = accent;
      ctx.fillRect(i * pitch, y, pitch * gap, 1);
    }
  }
  for (let i = 0; i < burst.count; i++) {
    drawEffect(ctx, w, h, u, env, burst.seed + i * 31, accent, burst.effects[i] as EntryGlitchEffectKind);
  }
  ctx.restore();
}

export function resizeEntryBuffer(canvas: HTMLCanvasElement) {
  if (typeof window === 'undefined') return;

  const iw = window.innerWidth || 1280;
  const ih = window.innerHeight || 720;
  // Bound the transient raster on high-DPI displays. Setting width resets the buffer.
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2073600 / (iw * ih)));
  const width = Math.max(320, Math.floor(iw * dpr));
  const height = Math.max(240, Math.floor(ih * dpr));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
