import type * as THREE from 'three/webgpu';
import type { PostControls } from '../engine/look';

/**
 * Real-time finale collapse Sequence (Design Bible Section 9).
 *
 * Timeline:
 *  - 0.0 .. 12.0 s: The Pullback — camera unlocks and pulls rapidly upward above the set.
 *  - 12.0 .. 25.0 s: FOV Inversion — FOV accelerates 46 -> 120 -> 165 deg; horizontal slit & edge bleed.
 *  - 25.0 .. 48.0 s: The Corridor — prismatic overexposure rushes toward optical whiteout.
 *  - 48.0 .. 48.55 s: The Snap — hairline cyan streak collapses to 1x1 pixel dot; audio hard-mutes.
 *  - 48.55 .. 59.55 s: Blackness Hold — absolute #000000 for 11 full seconds.
 *  - >= 59.55 s: Prompt — `[START NEW TAKE]`.
 */
export const COLLAPSE = {
  duration: 48,
  snapDuration: 0.55,
  holdDuration: 11,
} as const;

export type CollapsePhase = 'idle' | 'running' | 'hold' | 'prompt';

export interface CollapseOptions {
  /** Called once when the collapse sequence transitions from `idle` to `running`. */
  onEnter?: () => void;
  /** Called once when `[START NEW TAKE]` appears. */
  onPrompt?: () => void;
  /** *Reduce flashing*, asked every frame: the full-screen pattern then stands still. */
  calm?: () => boolean;
  /** *Reduced motion*, asked every frame: the camera then stays where the game has it. */
  still?: () => boolean;
  /** Loudness 0..1 from the volume settings, asked every frame. */
  volume?: () => number;
}

/** Under *Reduce flashing* the picture stops short of the whiteout (look.ts starts it at 0.65) … */
const CALM_PEAK = 0.65;
/** … and fades to black over the last seconds instead of snapping. */
const CALM_FADE_S = 8;

/** Whether main game audio must stay paused given tab visibility and collapse phase. */
export function shouldPauseGameAudio(
  visibilityState: DocumentVisibilityState,
  collapsePhase: CollapsePhase,
): boolean {
  return visibilityState === 'hidden' || (collapsePhase !== 'idle' && collapsePhase !== 'prompt');
}

export interface CollapseController {
  readonly phase: CollapsePhase;
  readonly elapsed: number;
  /** Fixed steps after the last line of a finale refusal, before the real-time Collapse. */
  refusalStep?: number;
  start(): void;
  setPaused(paused: boolean): void;
  update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    controls: PostControls,
    focus: { x: number; z: number },
  ): void;
  dispose(): void;
}

interface CollapseAudio {
  ctx: AudioContext;
  master: GainNode;
  subOsc: OscillatorNode;
  toneOsc: OscillatorNode;
  muted: boolean;
}

function startCollapseAudio(): CollapseAudio | null {
  try {
    if (!window.AudioContext) return null;
    const ctx = new window.AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.001;
    master.connect(ctx.destination);

    // Layer 1: 28 Hz tectonic sub-bass rumble.
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sawtooth';
    subOsc.frequency.value = 28;
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 65;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(master);

    // Layer 3: Pure clinical sine sweep 180 Hz -> 14,200 Hz.
    const toneOsc = ctx.createOscillator();
    toneOsc.type = 'sine';
    toneOsc.frequency.value = 180;
    const toneGain = ctx.createGain();
    toneGain.gain.value = 0.12;
    toneOsc.connect(toneGain);
    toneGain.connect(master);

    subOsc.start();
    toneOsc.start();
    return { ctx, master, subOsc, toneOsc, muted: false };
  } catch {
    return null;
  }
}

export function createCollapseController(options?: CollapseOptions): CollapseController {
  let phase: CollapsePhase = 'idle';
  let elapsed = 0;
  let roundingError = 0;
  let paused = false;
  let audio: CollapseAudio | null = null;
  const snapEnd = COLLAPSE.duration + COLLAPSE.snapDuration;
  const holdEnd = snapEnd + COLLAPSE.holdDuration;

  const hardMuteAudio = () => {
    if (!audio || audio.muted) return;
    audio.muted = true;
    try {
      // Hard-mute to -inf dB on the exact snap frame. Zero reverb tail.
      audio.master.gain.cancelScheduledValues(audio.ctx.currentTime);
      audio.master.gain.setValueAtTime(0, audio.ctx.currentTime);
      audio.subOsc.stop();
      audio.toneOsc.stop();
      void audio.ctx.close();
    } catch {
      // Ignore already-closed audio context.
    }
    audio = null;
  };

  return {
    get phase() {
      return phase;
    },
    get elapsed() {
      return elapsed;
    },
    start() {
      if (phase !== 'idle') return;
      phase = 'running';
      elapsed = 0;
      roundingError = 0;
      audio = startCollapseAudio();
      if (audio && paused) {
        try {
          void audio.ctx.suspend?.()?.catch?.(() => {});
        } catch {
          // Ignore stub or already-closed audio context.
        }
      }
      options?.onEnter?.();
    },
    setPaused(nextPaused) {
      paused = nextPaused;
      if (!audio || audio.muted) return;
      try {
        if (nextPaused) void audio.ctx.suspend?.()?.catch?.(() => {});
        else void audio.ctx.resume?.()?.catch?.(() => {});
      } catch {
        // Ignore stub or already-closed audio context.
      }
    },
    update(dt, camera, controls, focus) {
      if (phase === 'idle') return;
      // Compensated addition keeps fixed-step phase boundaries on the intended frame.
      const increment = dt - roundingError;
      const total = elapsed + increment;
      roundingError = total - elapsed - increment;
      elapsed = total;

      if (elapsed <= COLLAPSE.duration) {
        const p = elapsed / COLLAPSE.duration;
        const calm = options?.calm?.() ?? false;
        const f = calm ? Math.max(0, (elapsed - COLLAPSE.duration) / CALM_FADE_S + 1) : 0;
        controls.collapse = calm ? Math.min(p, CALM_PEAK) : p;
        controls.collapseFade = f * f * (3 - 2 * f);
        controls.collapseSnap = 0;
        controls.collapseTime = calm ? 0 : elapsed;

        // Camera pullback (0..12s) + FOV inversion (12..25s) + corridor rush (25..48s).
        const pull = Math.min(1, elapsed / 12);
        const inv = Math.max(0, Math.min(1, (elapsed - 12) / 13));
        const corr = Math.max(0, Math.min(1, (elapsed - 25) / 23));
        const dist = 21 + pull * pull * 55 + corr * 45;
        const height = 18 + pull * pull * 64 + corr * 38;
        const swirl = elapsed * (0.18 + corr * 0.9);
        if (!options?.still?.()) {
          camera.position.set(
            focus.x + Math.sin(swirl) * dist * 0.35,
            height,
            focus.z + Math.cos(swirl) * dist * 0.35,
          );
          camera.fov = 46 + pull * 16 + inv * 74 + corr * 32;
          camera.updateProjectionMatrix();
          camera.lookAt(focus.x, 0.9, focus.z);
        }

        if (audio && !audio.muted) {
          const now = audio.ctx.currentTime;
          audio.master.gain.setTargetAtTime((0.08 + p * 0.32) * (options?.volume?.() ?? 1), now, 0.1);
          // Exponential sweep 180 Hz -> 14,200 Hz.
          const freq = 180 * (14200 / 180) ** (p * p);
          audio.toneOsc.frequency.setTargetAtTime(freq, now, 0.05);
        }
      } else if (elapsed < snapEnd) {
        const sp = (elapsed - COLLAPSE.duration) / COLLAPSE.snapDuration;
        const calm = options?.calm?.() ?? false;
        controls.collapse = calm ? CALM_PEAK : 1;
        controls.collapseFade = calm ? 1 : 0;
        controls.collapseSnap = calm ? 0 : sp;
        controls.collapseTime = calm ? 0 : elapsed;
        if (sp > 0.85) hardMuteAudio();
      } else {
        hardMuteAudio();
        controls.collapse = 0;
        controls.collapseFade = 0;
        controls.collapseSnap = 1;
        const next = elapsed >= holdEnd ? 'prompt' : 'hold';
        const reached = next === 'prompt' && phase !== 'prompt';
        phase = next;
        if (reached) options?.onPrompt?.();
      }
    },
    dispose() {
      hardMuteAudio();
    },
  };
}
