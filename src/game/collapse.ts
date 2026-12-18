/**
 * The Collapse sequence (design bible, section 9), real time, no video. A pure timeline: given
 * the seconds since the `collapse` event it returns the camera pose, the post controls, the fade,
 * the audio state and what the HUD shows. The game advances it by the presented frame time, which
 * in test mode is stepped time (game.ts, steppedSeconds), so a run is deterministic.
 *
 *   0 to 12 s   the pullback: the camera climbs straight up, away from the player
 *   12 to 25 s  field of view inversion: the angle widens from the play view to 175 degrees
 *   25 to 48 s  the corridor of refracted light (TSL full-screen, engine/fx/collapse.ts)
 *   throughout  radial channel split 0.002 -> 0.45; sodium burn, polygonal bleed, prism streaks;
 *               exposure climbs to white-out from 36 s
 *   48.000 s    the snap: on one frame every pass ends; a cyan hairline shrinks to a 1 x 1 dot
 *   48.6 s      absolute black for 11 seconds; audio hard-muted since the snap
 *   59.6 s      done: the title shows only [START NEW TAKE]
 *
 * Reduced motion: no camera move, no lens or colour effects; a plain fade to black, the same
 * black hold, then the same title.
 */
import type { CollapseAudio } from '../engine/audio/api';
import type { CollapseControls } from '../engine/fx/collapse';
import type { CameraPose } from './camera';

export const COLLAPSE = {
  pullbackEnd: 12,
  fovEnd: 25,
  corridorStart: 25,
  /** The snap: every pass ends on this exact second. */
  cut: 48,
  /** The hairline shrinks to a dot by `dot`, the dot vanishes at `lineEnd`. */
  dot: 48.5,
  lineEnd: 48.6,
  blackHold: 11,
  /** Metres the camera climbs during the pullback. */
  rise: 140,
  /** Horizontal offset left at the top, as a share of the starting offset (keeps lookAt stable). */
  topOffset: 0.015,
  fovTo: 175,
  /** Under the corridor: share of the starting camera distance, and the lens angle. */
  corridorZoom: 0.55,
  corridorFov: 110,
  split: { from: 0.002, to: 0.45 },
  exposure: { from: 36, max: 12 },
  burn: { from: 2, to: 12 },
  wire: { from: 14, to: 24, fadeFrom: 30, fadeTo: 40, rest: 0.35 },
  corridorRamp: 3,
  prism: { from: 38, to: 48 },
  /** The paint lifts off the floor (seconds), and the motes it leaves rise until they thin out. */
  lift: { from: 0.4, to: 11 },
  motes: { in: 3, from: 16, to: 30 },
  /** Reduced motion: seconds of the plain fade to black. */
  reducedFade: 3,
} as const;

export type CollapsePhase = 'pullback' | 'inversion' | 'corridor' | 'line' | 'black' | 'fade' | 'done';
/** What the HUD shows: the blinking cursor, nothing (black), or the new-take title. */
export type CollapseHud = 'cursor' | 'black' | 'done';

export interface CollapseStart {
  /** Camera position when the event fired. */
  from: { x: number; y: number; z: number };
  /** Point the camera looked at (the player). */
  target: { x: number; y: number; z: number };
  fov: number;
  far: number;
}

export interface CollapseFrame {
  t: number;
  phase: CollapsePhase;
  /** Camera pose, or null to leave the camera where it is. */
  camera: CameraPose | null;
  post: CollapseControls;
  /** 0..1 fade to black of the regular post stack. */
  fade: number;
  audio: CollapseAudio;
  hud: CollapseHud;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const smooth = (t: number, a: number, b: number) => {
  const x = ramp(t, a, b);
  return x * x * (3 - 2 * x);
};

/** Seconds from the event to the end of the black hold. */
export function collapseLength(reduced: boolean): number {
  return (reduced ? COLLAPSE.reducedFade : COLLAPSE.lineEnd) + COLLAPSE.blackHold;
}

export function collapsePhase(t: number, reduced: boolean): CollapsePhase {
  if (t >= collapseLength(reduced)) return 'done';
  if (reduced) return t < COLLAPSE.reducedFade ? 'fade' : 'black';
  if (t < COLLAPSE.pullbackEnd) return 'pullback';
  if (t < COLLAPSE.corridorStart) return 'inversion';
  if (t < COLLAPSE.cut) return 'corridor';
  if (t < COLLAPSE.lineEnd) return 'line';
  return 'black';
}

function camera(t: number, s: CollapseStart): CameraPose {
  const C = COLLAPSE;
  if (t >= C.corridorStart) {
    // Under the corridor the lens drops back into the room, wide, so the walls carry the run.
    const k = C.corridorZoom;
    return {
      x: s.target.x + (s.from.x - s.target.x) * k,
      y: s.target.y + (s.from.y - s.target.y) * k,
      z: s.target.z + (s.from.z - s.target.z) * k,
      tx: s.target.x,
      ty: s.target.y,
      tz: s.target.z,
      fov: C.corridorFov,
      far: s.far,
      up: [0, 1, 0],
    };
  }
  // Violent: slow out of the shoulder view, then accelerating up.
  const u = ramp(t, 0, C.pullbackEnd) ** 2.4;
  const ox = s.from.x - s.target.x;
  const oz = s.from.z - s.target.z;
  const oh = Math.hypot(ox, oz) || 1;
  const keep = lerp(1, C.topOffset, Math.min(1, u * 3));
  const top = s.from.y + C.rise;
  const y = lerp(s.from.y, top, u);
  // Screen up turns from world up to "away from where the camera came from" as it looks down.
  const w = Math.min(1, u * 3);
  const ux = (-ox / oh) * w;
  const uy = 1 - w;
  const uz = (-oz / oh) * w;
  const un = Math.hypot(ux, uy, uz) || 1;
  const f = ramp(t, C.pullbackEnd, C.fovEnd) ** 1.8;
  return {
    x: s.target.x + ox * keep,
    y,
    z: s.target.z + oz * keep,
    tx: s.target.x,
    ty: s.target.y,
    tz: s.target.z,
    fov: lerp(s.fov, C.fovTo, f),
    far: Math.max(s.far, y + 80),
    up: [ux / un, uy / un, uz / un],
  };
}

const OFF: CollapseControls = {
  on: false,
  split: COLLAPSE.split.from,
  exposure: 1,
  burn: 0,
  wire: 0,
  corridor: 0,
  prism: 0,
  lift: 0,
  motes: 0,
  time: 0,
  black: 0,
  line: -1,
};

/** The whole state of the sequence at `t` seconds. Pure. */
export function collapseAt(t: number, start: CollapseStart, reduced: boolean): CollapseFrame {
  const C = COLLAPSE;
  const phase = collapsePhase(t, reduced);
  if (reduced) {
    const fade = ramp(t, 0, C.reducedFade);
    return {
      t,
      phase,
      camera: null,
      post: { ...OFF },
      fade,
      audio: { t, cut: t >= C.reducedFade, reduced: true },
      hud: phase === 'done' ? 'done' : phase === 'fade' ? 'cursor' : 'black',
    };
  }
  const cam = camera(Math.min(t, C.cut), start);
  if (t >= C.cut) {
    // The snap: one frame ends every pass. Only the hairline, then the dot, then nothing.
    const line = t < C.dot ? 0.5 * (1 - ramp(t, C.cut, C.dot)) ** 2 : t < C.lineEnd ? 0 : -1;
    return {
      t,
      phase,
      camera: cam,
      post: { ...OFF, on: true, black: 1, line, time: t },
      fade: 0,
      audio: { t, cut: true, reduced: false },
      hud: phase === 'done' ? 'done' : 'black',
    };
  }
  const W = C.wire;
  const wire = smooth(t, W.from, W.to) * lerp(1, W.rest, smooth(t, W.fadeFrom, W.fadeTo));
  const exposure =
    t <= C.exposure.from ? 1 : C.exposure.max ** ((t - C.exposure.from) / (C.cut - C.exposure.from));
  return {
    t,
    phase,
    camera: cam,
    post: {
      on: true,
      split: C.split.from * (C.split.to / C.split.from) ** (t / C.cut),
      exposure,
      burn: smooth(t, C.burn.from, C.burn.to),
      wire,
      corridor: smooth(t, C.corridorStart, C.corridorStart + C.corridorRamp),
      prism: smooth(t, C.prism.from, C.prism.to),
      lift: smooth(t, C.lift.from, C.lift.to),
      motes: ramp(t, 0, C.motes.in) * (1 - smooth(t, C.motes.from, C.motes.to)),
      time: t,
      black: 0,
      line: -1,
    },
    fade: 0,
    audio: { t, cut: false, reduced: false },
    hud: 'cursor',
  };
}

/** The running sequence: a clock and the pose it started from. */
export interface Collapse {
  readonly active: boolean;
  readonly frame: CollapseFrame | null;
  start(start: CollapseStart, reduced: boolean): void;
  /** Advances by `dt` seconds and returns the new frame (null when not running). */
  advance(dt: number): CollapseFrame | null;
  /** Jumps to `t` seconds since the start (test mode: stepped time). */
  seek(t: number): CollapseFrame | null;
  reset(): void;
}

export function createCollapse(): Collapse {
  let t = 0;
  let from: CollapseStart | null = null;
  let reduced = false;
  let frame: CollapseFrame | null = null;
  return {
    get active() {
      return from !== null;
    },
    get frame() {
      return frame;
    },
    start(s, r) {
      if (from) return;
      from = s;
      reduced = r;
      t = 0;
      frame = collapseAt(0, s, r);
    },
    advance(dt) {
      return this.seek(t + Math.max(0, dt));
    },
    seek(next) {
      if (!from) return null;
      // The black hold and the title wait; nothing runs past the end.
      t = Math.min(collapseLength(reduced), Math.max(t, next));
      frame = collapseAt(t, from, reduced);
      return frame;
    },
    reset() {
      from = null;
      frame = null;
      t = 0;
    },
  };
}
