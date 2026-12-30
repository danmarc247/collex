/**
 * Movement of a boss: which clip of its file shows, and where in it, from what the simulation reports.
 *
 * Attacks, falls and recoils are pinned to simulation steps, so the blow of the clip lands in the step
 * the attack hits. Only standing and walking run by themselves; the walk keeps pace with the ground.
 */
import * as THREE from 'three/webgpu';
import { BOSS_ATTACKS, ENEMY } from '../../../sim/tuning';
import type { EnemyAnim } from '../../../sim/world/traits';
import type { PosePart } from '../../contracts';
import type { Smaller } from './bossWeight/smaller';

export const BOSS_CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit_A', 'Death_A'] as const;
/** Joints that carry the body. */
const LEGS = /^(Hips|UpLeg|Leg|Foot)/;

export type BossClip = (typeof BOSS_CLIPS)[number];

export const BOSS_MOTION = {
  /** Parts of the attack clip: arm back, blow, back to rest (scripts/rig-actors.mjs). */
  strikeFrom: 0.42,
  strikeTo: 0.58,
  /** The blow is through after this many steps, also when the attack stays active for longer. */
  strikeSteps: 7,
  /** Steps back to rest after a Sector attack; the boss's own attacks have their own length. */
  castRecoverSteps: 26,
  /** The recoil of a phase change: thrown back fast, upright again slowly. */
  recoilAt: 0.28,
  recoilSteps: 8,
  /** Length of the recoil when the simulation names none. */
  shiftSteps: 48,
  /** Kneels while the core overloads, falls while it collapses (fx/deathChoreography.ts). */
  kneelAt: 0.4,
  kneelSteps: 62,
  fallSteps: 38,
  /**
   * How far ahead of the hip a foot lands, in leg lengths, the share of a double step it stands on the
   * floor, and the seconds of a double step (WALK and RUN in scripts/rig-actors.mjs).
   */
  walk: { step: 0.41, duty: 0.52, seconds: 1 },
  run: { step: 0.5, duty: 0.36, seconds: 0.65 },
  /** Faster than this pace the walk becomes a run. */
  walkTempo: 1.5,
  minTempo: 0.45,
  maxTempo: 1.8,
  still: 0.15,
} as const;

/** What the simulation says about a boss in this frame. All counts are steps, -1 for "never". */
export interface BossSigns {
  state: EnemyAnim;
  steps: number;
  /** Metres per second. */
  speed: number;
  /** Index into `BOSS_ATTACKS`. */
  attack: number;
  /** Announced length of the warning, 0 for the attack's own. */
  windup: number;
  /** Since the last phase change. */
  shifted: number;
  /** Length of the protection that came with it: the boss stands upright when it ends. */
  protection?: number;
  /** An attack of its Sector: progress of the warning (1 = it hits), since the hit, since its end. */
  cast: { progress: number; struck: number; over?: number } | null;
  /** Since its death. */
  dead: number;
}

export interface BossPose {
  clip: BossClip;
  /** Place in the clip, 0 to 1, or null when the clip runs by itself. */
  share: number | null;
  /** Pace of a clip that runs by itself. */
  tempo: number;
  /** Seconds to fade into it. */
  fade: number;
}

const M = BOSS_MOTION;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const groundSpeed = (leg: number, gait: { step: number; duty: number; seconds: number }) =>
  (2 * leg * gait.step) / (gait.duty * gait.seconds);

/** Back early and then held, so that the raised arm can be read as the warning. */
const raised = (progress: number) => M.strikeFrom * (1 - (1 - clamp01(progress)) ** 2.4);
const blow = (steps: number) => M.strikeFrom + (M.strikeTo - M.strikeFrom) * clamp01(steps / M.strikeSteps);
const back = (steps: number, length: number) => M.strikeTo + (1 - M.strikeTo) * clamp01(steps / length);

const pinned = (clip: BossClip, share: number, fade: number): BossPose => ({ clip, share, tempo: 1, fade });

/** `leg` is the length of its legs in metres, as drawn. */
export function bossPose(s: Readonly<BossSigns>, leg: number): BossPose {
  if (s.dead >= 0) {
    const down =
      s.dead < M.kneelSteps
        ? (M.kneelAt * s.dead) / M.kneelSteps
        : M.kneelAt + (1 - M.kneelAt) * clamp01((s.dead - M.kneelSteps) / M.fallSteps);
    return pinned('Death_A', down, 0.12);
  }
  const protection = s.protection ?? M.shiftSteps;
  if (s.shifted >= 0 && s.shifted < protection) {
    const share =
      s.shifted < M.recoilSteps
        ? (M.recoilAt * s.shifted) / M.recoilSteps
        : M.recoilAt + ((1 - M.recoilAt) * (s.shifted - M.recoilSteps)) / (protection - M.recoilSteps);
    return pinned('Hit_A', share, 0.06);
  }
  const own = BOSS_ATTACKS[s.attack] ?? BOSS_ATTACKS[0];
  switch (s.state) {
    case 'stagger':
      return pinned('Hit_A', clamp01(s.steps / ENEMY.staggerSteps), 0.06);
    case 'windup':
      return pinned('Attack', raised(s.steps / Math.max(1, s.windup || own.windup)), 0.12);
    case 'strike':
      return pinned('Attack', blow(s.steps), 0.05);
    case 'recover':
      return pinned('Attack', back(s.steps, own.recover), 0.1);
  }
  if (s.cast) {
    const { progress, struck, over = -1 } = s.cast;
    if (over >= 0) return pinned('Attack', back(over, M.castRecoverSteps), 0.1);
    return pinned('Attack', struck >= 0 ? blow(struck) : raised(progress), 0.12);
  }
  if (s.speed < M.still) return { clip: 'Idle', share: null, tempo: 1, fade: 0.25 };
  const walking = s.speed / groundSpeed(leg, M.walk);
  const runs = walking > M.walkTempo;
  const tempo = runs ? s.speed / groundSpeed(leg, M.run) : walking;
  return {
    clip: runs ? 'Run' : 'Walk',
    share: null,
    tempo: Math.min(M.maxTempo, Math.max(M.minTempo, tempo)),
    fade: 0.25,
  };
}

const DEAD: Readonly<BossSigns> = {
  state: 'dead',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: 0,
};

interface Track {
  readonly action: THREE.AnimationAction;
  weight: number;
}

/** Plays the clips of one boss figure. */
/** What bossWeight/ lays over the clips: told the signs, then asked around each update of the mixer. */
export interface WeightLayer {
  /** Metres per second at which the floor runs back under a figure that walks on the spot: in a pane that shows it. */
  floorRuns: number;
  follow(signs: Readonly<BossSigns>): void;
  /** Gives it the ways of a smaller boss in the same body. */
  becomes(own: Smaller): void;
  restore(): void;
  update(dt: number, gait: { readonly phase: number; readonly duty: number } | null, lent: number): void;
}

export class BossMotion {
  private readonly mixer: THREE.AnimationMixer;
  private readonly tracks = new Map<BossClip, Track>();
  private front: Track | null = null;
  private fade = 0;
  private frozen = false;
  private posing: Readonly<{ parts: readonly PosePart[]; weight: number }> | null = null;
  private readonly halves = new Map<string, THREE.AnimationAction>();

  /** Lays weight and planted feet over the clips. */
  weight: WeightLayer | null = null;

  /** `leg`: length of the legs in metres, as drawn. */
  constructor(
    private readonly model: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    private readonly leg: number,
  ) {
    this.mixer = new THREE.AnimationMixer(model);
    for (const name of BOSS_CLIPS) {
      const clip = clips.find((c) => c.name === name);
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      action.setEffectiveWeight(0);
      action.play();
      this.tracks.set(name, { action, weight: 0 });
    }
  }

  /** Once per frame, before `update`. */
  follow(signs: Readonly<BossSigns>): void {
    this.frozen = signs.state === 'frozen' && signs.dead < 0;
    if (this.frozen) return;
    this.weight?.follow(signs);
    const pose = bossPose(signs, this.leg);
    const track = this.tracks.get(pose.clip);
    if (!track) return;
    if (track !== this.front) {
      // The first clip shows at once; a clip that starts anew starts at its beginning.
      if (!this.front) track.weight = 1;
      if (track.weight === 0) track.action.time = 0;
      this.front = track;
      this.fade = pose.fade;
    }
    const { action } = track;
    action.timeScale = pose.share === null ? pose.tempo : 0;
    // A clip that has ended would jump to its beginning.
    if (pose.share !== null) action.time = Math.min(pose.share, 0.9999) * action.getClip().duration;
  }

  /** Once per frame after the death, `steps` after it. */
  fall(steps: number): void {
    this.follow({ ...DEAD, dead: steps });
  }

  /**
   * Lays a pose over the motion of the fight, which goes on from the same place afterwards. Legs and upper body
   * may come from different clips, so that a body can stride and strike at once.
   */
  pose(over: Readonly<{ parts: readonly PosePart[]; weight: number }> | null): void {
    this.posing = over;
  }

  update(dt: number): void {
    const { posing } = this;
    if ((this.frozen && !posing) || !this.front) return;
    const step = this.fade > 0 ? dt / this.fade : 1;
    let total = 0;
    for (const t of this.tracks.values()) {
      t.weight = clamp01(t.weight + (t === this.front ? step : -step));
      total += t.weight;
    }
    const own = posing ? 1 - posing.weight : 1;
    for (const t of this.tracks.values()) t.action.setEffectiveWeight((t.weight / total) * own);
    for (const action of this.halves.values()) action.setEffectiveWeight(0);
    if (posing)
      for (const part of posing.parts) {
        const action = this.half(part.clip, part.half);
        action?.setEffectiveWeight(part.weight * posing.weight);
        if (action) action.time = Math.min(part.share, 0.9999) * action.getClip().duration;
      }
    // The fight stands still during a pose.
    this.weight?.restore();
    this.mixer.update(posing ? 0 : dt);
    this.weight?.update(dt, this.gait(), posing?.weight ?? 0);
  }

  /** Where in its double step it is, while it walks or runs. */
  private gait() {
    const { front } = this;
    const run = front === this.tracks.get('Run');
    if (!front || (!run && front !== this.tracks.get('Walk'))) return null;
    const { action } = front;
    return { phase: action.time / action.getClip().duration, duty: (run ? M.run : M.walk).duty };
  }

  /** The part of a clip that moves one half of the body. Made at the first pose. */
  private half(clip: string, half: PosePart['half']): THREE.AnimationAction | null {
    const key = `${clip} ${half}`;
    const known = this.halves.get(key);
    if (known) return known;
    const whole = this.tracks.get(clip as BossClip)?.action.getClip();
    if (!whole) return null;
    const own = whole.tracks.filter((track) => LEGS.test(track.name) === (half === 'legs'));
    const action = this.mixer.clipAction(new THREE.AnimationClip(key, whole.duration, own));
    action.timeScale = 0;
    action.setEffectiveWeight(0);
    action.play();
    this.halves.set(key, action);
    return action;
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }
}
