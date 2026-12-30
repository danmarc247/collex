/**
 * The weight of a boss, laid over its clips (bossMotion.ts): feet that stay where they stand, a pelvis that starts every
 * blow, a long build-up, a dead stop, a slow way back, and a body that never quite rests. The simulation says what happens and
 * when; this layer only reads it. openspec: hero-motion.
 */
import type * as THREE from 'three/webgpu';
import { BOSS_ATTACKS } from '../../../../sim/tuning';
import type { BossSigns } from '../bossMotion';
import type { BossArchetypeId } from '../bossSpecs';
import { Spring } from '../heroMotion/spring';
import { accented, type Blow, CLOSES, coiling, driving, type Homes, rising, STEPS_IN } from './blows';
import { CHARACTERS, type Character } from './characters';
import { BossFooting, type Stand } from './footing';
import { add, blank, type Pose, poseOf, SIZE } from './pose';
import { BossSkeleton } from './skeleton';
import { type Smaller, smallerCharacter } from './smaller';

/** What the clips do in this frame: the phase of the walk, or null, and the share of it a foot carries. */
export interface Gait {
  readonly phase: number;
  readonly duty: number;
}

const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;
/** Steps of the way back after an attack of its Sector (BOSS_MOTION.castRecoverSteps). */
const CAST_BACK = 26;
/** Part of the warning of such an attack that a step takes, about. */
const CAST_STEPS = 60;
/** Seconds of a step on the spot, into the stance of a warning (both feet are down before the blow), into it and out of it. */
const STEP = { turn: 0.26, coil: 0.18, blow: 0.15, back: 0.4 } as const;
/** How fast the body finds its pose between attacks (1/s). */
const SETTLES = 5.5;
const HURT = poseOf({ sink: 0.16, ahead: -0.13, hipsP: -5, headP: 8, leftRise: 12, rightRise: 12 });
const clamp = (x: number, most: number) => Math.min(most, Math.max(-most, x));

export class BossWeight {
  readonly footing = new BossFooting();
  floorRuns = 0;
  /** What is laid over the clip in this frame. */
  readonly drawn = blank();
  private readonly held: Pose;
  private readonly began = blank();
  private readonly goal = blank();
  private readonly at: Stand = { x: 0, z: 0, yaw: 0 };
  private head: Spring;
  private trail: Spring;
  private readonly blows: ReturnType<typeof accented>;
  private signs: Readonly<BossSigns> | null = null;
  private act = '';
  private clock = 0;
  private yaw = Number.NaN;
  private share = 1;
  private stands = 1;

  static of(
    model: THREE.Object3D,
    id: BossArchetypeId,
    body: THREE.Object3D,
    calm: () => boolean,
  ): BossWeight | null {
    const bones = BossSkeleton.of(model);
    return bones && new BossWeight(bones, CHARACTERS[id], body, calm);
  }

  private constructor(
    private readonly bones: BossSkeleton,
    private who: Character,
    /** What the simulation moves and turns. */
    private readonly body: THREE.Object3D,
    private readonly calm: () => boolean,
  ) {
    this.held = who.rest.slice();
    this.trail = new Spring(who.follows[0], 0.7);
    this.head = new Spring(who.follows[1], 0.85);
    this.blows = accented(who.accent);
  }

  /** It is a smaller boss in this body: from now on it has the ways of that one. */
  becomes(own: Smaller): void {
    this.who = smallerCharacter(this.who, own);
    this.held.set(this.who.rest);
    this.trail = new Spring(this.who.follows[0], 0.7);
    this.head = new Spring(this.who.follows[1], 0.85);
  }

  follow(signs: Readonly<BossSigns>): void {
    this.signs = signs;
  }

  /** Before each update of the mixer. */
  restore(): void {
    this.bones.restore();
  }

  /** After it. `lent`: share of the body that a pose of the entrance holds. */
  update(dt: number, gait: Gait | null, lent: number): void {
    const { signs, who, body, at } = this;
    if (!signs) return;
    const falls = signs.dead >= 0;
    this.share += clamp((falls ? 0 : 1) - this.share, dt / 0.12);
    const share = this.share * (1 - lent);
    if (share <= 0) {
      this.footing.reset();
      return;
    }
    const calm = this.calm();
    this.clock += dt;
    const metres = this.bones.leg * this.bones.unit();
    body.updateWorldMatrix(true, false);
    at.x = body.matrixWorld.elements[12] as number;
    at.z = body.matrixWorld.elements[14] as number;
    at.yaw = Math.atan2(body.matrixWorld.elements[8] as number, body.matrixWorld.elements[10] as number);

    const { footing } = this;
    if (gait) footing.runs += this.floorRuns * dt;
    footing.runsX = Math.sin(at.yaw) * footing.runs;
    footing.runsZ = Math.cos(at.yaw) * footing.runs;
    at.x += footing.runsX;
    at.z += footing.runsZ;

    const { homes, seconds, coil } = this.pose(dt, signs);
    if (gait) this.footing.walk(dt, at, metres, who.stands, gait.phase, gait.duty);
    else this.footing.stand(dt, at, metres, homes, seconds);

    const { drawn: p } = this;
    p.set(this.held);
    const rests = !this.act && !gait;
    this.stands += ((rests ? 1 : 0) - this.stands) * (1 - Math.exp(-dt / 0.3));
    this.turns(dt, calm);
    if (gait) this.treads(gait);
    if (!calm) {
      // A blow on its way belongs to nobody's habits.
      const free = this.act === 'strike' ? 0 : 1;
      if (free) who.habit(p, this.clock, this.stands, coil);
      this.breathes(this.stands);
    }
    this.bones.write(p, this.footing, share);
  }

  /** The pose of the state in `held`, and where the feet belong. */
  private pose(dt: number, s: Readonly<BossSigns>): { homes: Homes; seconds: number; coil: number } {
    const { held, began, who, blows } = this;
    const own = BOSS_ATTACKS[s.attack] ?? BOSS_ATTACKS[0];
    let act = '';
    let share = 0;
    let steps = 0;
    let blow: Blow = blows[0];
    const hurt = s.state === 'stagger' || (s.shifted >= 0 && s.shifted < (s.protection ?? 0));
    if (hurt) act = 'hurt';
    else if (s.state === 'windup' || s.state === 'strike' || s.state === 'recover') {
      act = s.state;
      blow = blows[s.attack] ?? blows[0];
      const length = s.state === 'windup' ? s.windup || own.windup : own.recover;
      share = Math.min(1, s.steps / Math.max(1, length));
      steps = s.state === 'windup' ? length - s.steps : s.steps;
    } else if (s.cast) {
      const { progress, struck, over = -1 } = s.cast;
      act = over >= 0 ? 'recover' : struck >= 0 ? 'strike' : 'windup';
      share = over >= 0 ? Math.min(1, over / CAST_BACK) : progress;
      steps = struck >= 0 ? struck : (1 - progress) * CAST_STEPS;
    }
    if (act !== this.act) {
      this.act = act;
      began.set(held);
    }
    switch (act) {
      case 'windup':
        coiling(held, began, blow, share, steps);
        return steps <= STEPS_IN
          ? { homes: blow.lands, seconds: STEP.blow, coil: 0 }
          : { homes: blow.stands, seconds: STEP.coil, coil: share };
      case 'strike':
        // The last step of the warning is where the pelvis already is on its way.
        driving(held, blow.coil, blow, steps);
        return { homes: blow.lands, seconds: STEP.blow, coil: 0 };
      case 'recover':
        rising(held, blow, who.rest, share);
        return { homes: share < CLOSES ? blow.lands : who.stands, seconds: STEP.back, coil: 0 };
    }
    const goal = this.goal;
    goal.set(who.rest);
    if (act) for (let i = 0; i < SIZE; i++) goal[i] = (goal[i] as number) + (HURT[i] as number);
    const k = 1 - Math.exp(-dt * SETTLES * (act ? 3 : 1));
    for (let i = 0; i < SIZE; i++)
      held[i] = (held[i] as number) + ((goal[i] as number) - (held[i] as number)) * k;
    return { homes: who.stands, seconds: STEP.turn, coil: 0 };
  }

  /** The feet and the pelvis turn first, the chest comes after them, and the head has its own way. */
  private turns(dt: number, calm: boolean): void {
    const { at, trail, head, drawn: p } = this;
    if (Number.isNaN(this.yaw)) this.yaw = at.yaw;
    const turned = at.yaw - this.yaw;
    this.yaw = at.yaw;
    const by = (turned - TAU * Math.round(turned / TAU)) * DEG;
    if (calm) {
      trail.rest();
      head.rest();
      return;
    }
    trail.value = clamp(trail.value - by, 46);
    head.value = clamp(head.value - by, 30);
    trail.to(0, dt);
    head.to(0, dt);
    add(p, 'spineY', trail.value * 0.45);
    add(p, 'chestY', trail.value * 0.55);
    // It looks ahead while the shoulders still turn.
    add(p, 'headY', head.value - trail.value);
  }

  private treads({ phase }: Gait): void {
    const { drawn: p, who } = this;
    const [over, tips, against, sags] = who.tread;
    // 1 over the left foot, which lands at 0 and carries until a half.
    const left = Math.sin(TAU * phase);
    const fallen = (phase * 2) % 1;
    add(p, 'aside', over * left);
    add(p, 'hipsR', -tips * left);
    add(p, 'chestR', tips * 0.8 * left);
    add(p, 'hipsY', -against * 0.6 * Math.cos(TAU * phase));
    add(p, 'chestY', against * Math.cos(TAU * (phase - 0.06)));
    add(p, 'sink', sags * Math.sin(Math.PI * Math.min(1, fallen * 2.6)));
    add(p, 'chestP', 90 * sags * Math.sin(Math.PI * Math.min(1, fallen * 2)));
  }

  /** From one leg to the other, and breath. */
  private breathes(much: number): void {
    const { drawn: p, who, clock } = this;
    const leans = Math.sin((clock / who.shifts) * Math.PI);
    const breath = Math.sin(clock * 1.7);
    add(p, 'aside', 0.055 * leans * much);
    add(p, 'hipsR', -4 * leans * much);
    add(p, 'chestR', 3.4 * leans * much);
    add(p, 'chestP', 1.6 * breath);
    add(p, 'spineP', 0.8 * breath);
    add(p, 'sink', 0.008 * breath);
  }
}
