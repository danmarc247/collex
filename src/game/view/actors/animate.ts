/**
 * Animation state machines: read one actor's simulation state and pick, blend and time its clip
 * through the tables in anim-table.ts. Pure functions of (state, steps, alpha, time); the rig does
 * the blending. Attack, dodge, hit and death clips are driven by simulation steps (time-warped so
 * the clip's impact frame lands on the first active step); locomotion is scaled by actual speed.
 */
import type { WeaponClass } from '../../../sim/items';
import { DODGE, ENEMY_STATS, PLAYER, WEAPONS } from '../../../sim/tuning';
import type { EnemyAnim, PlayerAnim } from '../../../sim/world/traits';
import {
  DEATH_CLIPS,
  DODGE_CLIP,
  ENEMY_ANIM,
  type EnemyAnimStyle,
  HIT_CLIPS,
  LOCOMOTION,
  LOW_POSES,
  PLAYER_ATTACK,
  PLAYER_IDLE,
  type SkinnedEnemy,
} from './anim-table';
import type { CharacterRig } from './character';
import { type GaitTable, playGait } from './gait';
import {
  BLEND,
  DEATH_SPEED,
  HERO_LOCO,
  IMPACT_AT,
  IMPACT_DEFAULT,
  type LocoTable,
  PLAYER_HEIGHT,
  STILL,
} from './tuning';

const TAU = Math.PI * 2;

/** Wraps an angle to -PI..PI. */
export function wrap(a: number): number {
  let d = a % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/**
 * Maps attack progress to clip time so the clip's impact fraction lands at the end of the wind-up.
 * p: steps since the attack started; windup, total: steps. The wind-up runs linearly (the clip's
 * own anticipation shows from the first frame); after the impact the swing carries through fast
 * and settles (ease-out), so the blow reads as heavy instead of a constant-speed sweep.
 */
export function warpAttack(p: number, windup: number, total: number, impact: number): number {
  const w = Math.max(1, windup);
  const t = Math.max(w + 1, total);
  if (p <= w) return (p / w) * impact;
  const x = Math.min(1, (p - w) / (t - w));
  return impact + (1 - (1 - x) * (1 - x)) * (1 - impact);
}

/** Relative direction of travel to facing: forward, back, left, right. */
export function sideOf(moveAngle: number, facing: number): 'forward' | 'back' | 'left' | 'right' {
  const d = wrap(moveAngle - facing);
  if (Math.abs(d) < Math.PI / 4) return 'forward';
  if (Math.abs(d) > (3 * Math.PI) / 4) return 'back';
  // Facing +z, a positive offset turns toward +x, which is the figure's left hand side.
  return d > 0 ? 'left' : 'right';
}

/** Locomotion clip and its speed for a ground speed, figure height and travel direction. */
export function locomotion(
  rig: CharacterRig,
  speed: number,
  figureHeight: number,
  side: 'forward' | 'back' | 'left' | 'right',
  table: LocoTable,
): void {
  let clip: string;
  if (side === 'back') clip = LOCOMOTION.back;
  else if (side === 'left' && speed > table.walkRunSplit) clip = LOCOMOTION.strafeLeft;
  else if (side === 'right' && speed > table.walkRunSplit) clip = LOCOMOTION.strafeRight;
  else clip = speed > table.walkRunSplit ? LOCOMOTION.run : LOCOMOTION.walk;
  const native = table.clipSpeed[clip] ?? 2;
  const scale = (speed / native) * (PLAYER_HEIGHT / Math.max(0.5, figureHeight));
  const ts = Math.min(table.maxScale, Math.max(table.minScale, scale));
  rig.play(clip, BLEND.loco, ts);
}

export interface PlayerAnimInput {
  state: PlayerAnim;
  /** Steps in state plus frame alpha. */
  steps: number;
  weapon: WeaponClass;
  unarmed: boolean;
  combo: number;
  attackSteps: number;
  speed: number;
  facing: number;
  moveAngle: number;
  /** Ground angle of the latest dodge, NaN when unknown. */
  dodgeAngle: number;
  /** Stable per-actor 0..1 for variant picks. */
  seed: number;
  figureHeight: number;
}

export function animatePlayer(rig: CharacterRig, s: PlayerAnimInput): void {
  // K-04 runs on long legs (hero-rig.ts): clip-specific stride and its own clip speeds while moving.
  rig.stride = 1;
  rig.plantFeet = s.state === 'idle' || (s.state === 'move' && s.speed < STILL);
  switch (s.state) {
    case 'move': {
      if (s.speed < STILL) {
        rig.play(s.unarmed ? 'Unarmed_Idle' : PLAYER_IDLE[s.weapon], BLEND.base);
        break;
      }
      const side = sideOf(s.moveAngle, s.facing);
      const { stride, walkRunSplit } = HERO_LOCO;
      rig.stride = s.speed > walkRunSplit ? stride.run : side === 'back' ? stride.back : stride.walk;
      locomotion(rig, s.speed, s.figureHeight, side, HERO_LOCO);
      break;
    }
    case 'attack': {
      const combo = Math.min(2, Math.max(0, s.combo | 0));
      const clip = PLAYER_ATTACK[s.weapon][combo as 0 | 1 | 2];
      const ws = WEAPONS[s.weapon];
      const windup = ws.windup[combo as 0 | 1 | 2];
      const total =
        s.attackSteps > 0
          ? s.attackSteps
          : windup + ws.active[combo as 0 | 1 | 2] + ws.recover[combo as 0 | 1 | 2];
      rig.play(clip, BLEND.snap, 1, true);
      rig.setTime(warpAttack(s.steps, windup, total, IMPACT_AT[clip] ?? IMPACT_DEFAULT) * rig.duration(clip));
      break;
    }
    case 'dodge': {
      const ang = Number.isNaN(s.dodgeAngle) ? s.moveAngle : s.dodgeAngle;
      const clip = DODGE_CLIP[sideOf(ang, s.facing)];
      rig.play(clip, BLEND.snap, 1, true);
      rig.setTime(Math.min(1, s.steps / DODGE.steps) * rig.duration(clip) * 0.92);
      break;
    }
    case 'hit': {
      const clip = HIT_CLIPS[s.seed < 0.5 ? 0 : 1];
      rig.play(clip, BLEND.hit, 1, true);
      rig.setTime(Math.min(1, s.steps / PLAYER.hitStateSteps) * rig.duration(clip) * 0.75);
      break;
    }
    case 'dead': {
      const clip = DEATH_CLIPS[s.seed < 0.5 ? 0 : 1];
      rig.play(clip, BLEND.death, 1, true);
      rig.setTime((s.steps / 60) * DEATH_SPEED);
      break;
    }
    default:
      rig.play(s.unarmed ? 'Unarmed_Idle' : PLAYER_IDLE[s.weapon], BLEND.base);
  }
}

export interface EnemyAnimInput {
  kind: SkinnedEnemy;
  state: EnemyAnim;
  steps: number;
  awake: boolean;
  speed: number;
  attack: number;
  /** Wind-up length from the telegraph event (steps), 0 for the kind's default. */
  windup: number;
  /** How long a stagger of this enemy lasts (steps). */
  staggerSteps: number;
  seed: number;
  figureHeight: number;
  time: number;
  /** How it walks and runs. */
  gait: GaitTable;
  /** Own clips instead of those of the kind. */
  style?: EnemyAnimStyle | null;
}

/** Per-actor memory the enemy machine needs between frames. */
export interface EnemyAnimMemory {
  asleepClip: string;
  wasAsleep: boolean;
  /** Time the wake clip started; -1 when none is playing. */
  wakeT0: number;
}

export function asleepClipFor(kind: SkinnedEnemy, seed: number, style?: EnemyAnimStyle | null): string {
  const list = (style?.set ?? ENEMY_ANIM[kind]).asleep;
  return list[Math.floor(seed * list.length) % list.length] ?? 'Idle';
}

/** Returns the mixer speed to use this frame (0 holds the pose). */
export function animateEnemy(rig: CharacterRig, s: EnemyAnimInput, mem: EnemyAnimMemory): number {
  const set = s.style?.set ?? ENEMY_ANIM[s.kind];
  const st = ENEMY_STATS[s.kind];
  if (!s.awake && s.state === 'idle') {
    rig.play(mem.asleepClip, BLEND.base, 0.94 + 0.12 * s.seed);
    mem.wasAsleep = true;
    return 1;
  }
  if (mem.wasAsleep) {
    mem.wasAsleep = false;
    if (LOW_POSES.has(mem.asleepClip) || set.wake !== 'Spawn_Ground') {
      mem.wakeT0 = s.time;
      rig.play(set.wake, BLEND.wake, 1.6, false, true);
    }
  }
  if (mem.wakeT0 >= 0) {
    const d = rig.duration(set.wake) / 1.6;
    if (s.time - mem.wakeT0 < d * 0.85 && (s.state === 'idle' || s.state === 'chase')) return 1;
    mem.wakeT0 = -1;
  }
  const atk = set.attack[Math.abs(s.attack | 0) % set.attack.length] ?? set.attack[0] ?? 'Idle';
  const impact = IMPACT_AT[atk] ?? IMPACT_DEFAULT;
  const dur = rig.duration(atk);
  switch (s.state) {
    case 'chase':
      if (s.speed < STILL) rig.play(set.idle, BLEND.base, 0.94 + 0.12 * s.seed);
      else playGait(rig, s.gait, s.speed, s.figureHeight);
      return 1;
    case 'windup': {
      // Held anticipation: the start of the attack clip, eased so the pose lingers before the blow.
      const w = s.windup > 0 ? s.windup : st.windup;
      const x = Math.min(1, s.steps / Math.max(1, w));
      rig.play(atk, BLEND.snap, 1, true);
      rig.setTime(impact * dur * 0.94 * (1 - (1 - x) ** 3));
      return 1;
    }
    case 'strike': {
      const x = Math.min(1, s.steps / Math.max(1, st.active));
      rig.play(atk, BLEND.snap, 1, true);
      rig.setTime((impact * 0.94 + (impact * 0.06 + (1 - impact) * 0.55) * x) * dur);
      return 1;
    }
    case 'recover': {
      const x = Math.min(1, s.steps / Math.max(1, st.recover));
      if (x < 0.6) {
        rig.play(atk, BLEND.snap, 1, true);
        rig.setTime((impact + (1 - impact) * (0.55 + 0.45 * (x / 0.6))) * dur);
      } else rig.play(set.idle, BLEND.base, 0.94 + 0.12 * s.seed);
      return 1;
    }
    case 'stagger': {
      rig.play(set.stagger, BLEND.hit, 1, true);
      rig.setTime(Math.min(1, s.steps / s.staggerSteps) * rig.duration(set.stagger));
      return 1;
    }
    case 'frozen':
      if (s.steps >= 0) return 0;
      // Held before its first step, for a line-up: it stands at rest, not in the pose of the bare model.
      rig.play(set.idle, BLEND.base, 0.94 + 0.12 * s.seed);
      return 1;
    case 'dead':
      animateDeath(rig, s.steps, s.seed, s.style);
      return 1;
    default:
      rig.play(set.idle, BLEND.base, 0.94 + 0.12 * s.seed);
      return 1;
  }
}

/** Death clip from the death step, then held on its last frame. */
export function animateDeath(
  rig: CharacterRig,
  stepsSinceDeath: number,
  seed: number,
  style?: EnemyAnimStyle | null,
): void {
  const clip = style?.death ?? DEATH_CLIPS[seed < 0.5 ? 0 : 1];
  rig.play(clip, BLEND.death, 1, true);
  rig.setTime((stepsSinceDeath / 60) * DEATH_SPEED);
}
