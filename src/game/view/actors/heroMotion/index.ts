/**
 * How K-04 moves: feet that stay where they stand, weight that arrives late, a hammer that both hands hold, and blows that
 * land on the step of the simulation. The state comes from the simulation and is only read; the first change shows in the
 * very next picture. Every weapon has its own arms (arms.ts); with bare hands they stay those of the clip. openspec: hero-motion.
 */
import type { PlayerAnimInput } from '../animate';
import { STYLES } from './arms';
import { type Course, type Feet, feetAt, follow, phaseAt } from './course';
import { Footing, type Ground, STANDS as SLOW } from './feet';
import { AT, blank, nearest, type PerPart, type Pose, poseOf, SIZE } from './pose';
import { type HeroBones, HeroSolver } from './solver';
import { PoseSpring, Spring } from './spring';
import { phasesOf } from './strikeStep';
import type { Style } from './style';
import { DASH_FEET, HAMMER, IDLE, STANDS, WHIRL_FEET } from './table';
import type { HeroTrail } from './trail';

export type HeroSigns = Pick<
  PlayerAnimInput,
  'state' | 'steps' | 'weapon' | 'unarmed' | 'combo' | 'attackSteps' | 'facing'
> &
  Omit<Ground, 'facing'>;

/** How fast each part finds its place (1/s), and how much it swings past it. */
const SETTLES: PerPart = { hips: 15, chest: 11, head: 17, arms: 9 };
const STARTS: PerPart = { hips: 30, chest: 21, head: 26, arms: 15 };
const DAMP: PerPart = { hips: 0.72, chest: 0.66, head: 0.85, arms: 0.62 };
const CALM: PerPart = { hips: 1, chest: 1, head: 1, arms: 1 };
/** Top speed of the player (m/s): there the run pose is full. */
const FAST = 7.2;
/** Steps in which a dash and a hit throw it into their pose, and after which a hit lets go. */
const THROWN = 3;
const LETS_GO = 4;
/** Seconds in which it gives the body to the clip of its death. */
const FALLS = 0.07;
/** The arc of the hammer in front of the body: degrees it catches up and rises, metres up and out. */
const ROUND = { back: 14, up: 24, high: 0.16, out: 0.08 } as const;
const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;
const clamp = (x: number, most: number) => Math.min(most, Math.max(-most, x));
/** What is laid on the torso of a clip: a little lower, ready to go. */
const PLAIN = poseOf({ sink: 0.085, ahead: 0.02, hipsP: 5, spineP: 7, chestP: 10, headP: 2 });
const PLAIN_RUN = poseOf({ sink: 0.095, ahead: 0.05, hipsP: 8, spineP: 12, chestP: 16, headP: 3 });
const PLAIN_DASH = poseOf({ sink: 0.3, ahead: 0.1, hipsP: 24, spineP: 26, chestP: 28, headP: 4 });
const PLAIN_HURT = poseOf({
  sink: 0.12,
  ahead: -0.12,
  chestP: 10,
  chestY: -24,
  spineY: -12,
  headP: 16,
  headY: 10,
});
export class HeroMotion {
  readonly feet = new Footing();
  /** The pose without what trails, the one the state began with, and the one that is drawn. */
  readonly held = IDLE.slice();
  readonly drawn = blank();
  private readonly began = blank();
  private readonly goal = blank();
  private readonly solver: HeroSolver;
  private readonly spring = new PoseSpring();
  private readonly signs: HeroSigns = {
    state: 'idle',
    steps: 0,
    weapon: 'halberd',
    unarmed: false,
    combo: 0,
    attackSteps: 0,
    facing: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
  };
  /** Antennas, hoses and pack, when there is a body to bend. */
  trail: HeroTrail | null = null;
  private own: Style | null = STYLES.halberd;
  private share = 1;
  private clock = 0;
  private facing = Number.NaN;
  private wasX = 0;
  private wasZ = 0;
  /** What hangs back when the body turns, brakes or sets off: turn of pelvis, chest, head, shaft; lean; place; dip. */
  private readonly late = {
    hips: new Spring(24, 0.8),
    chest: new Spring(16, 0.62),
    head: new Spring(34, 0.9),
    shaft: new Spring(10.5, 0.5),
    tips: new Spring(12, 0.45),
    pitch: new Spring(13, 0.5),
    roll: new Spring(13, 0.6),
    ahead: new Spring(17, 0.62),
    aside: new Spring(17, 0.62),
    dip: new Spring(17, 0.6),
  };
  /** 1: everything hangs loose. 0: a blow is on its way and nothing may bend it. */
  private loose = 1;

  constructor(
    hero: HeroBones,
    private readonly calm: () => boolean = () => false,
  ) {
    this.solver = new HeroSolver(hero);
  }

  /** The attack it plays by itself, or null when the clip does. */
  get course(): Course | null {
    const { state, combo } = this.signs;
    return this.own && state === 'attack' ? this.own.blows[clampCombo(combo)] : null;
  }

  /** Once a frame, before `write`. */
  read(s: Readonly<HeroSigns>): void {
    const now = this.signs;
    const own = s.unarmed ? null : STYLES[s.weapon];
    const anew = s.state !== now.state || s.combo !== now.combo || s.steps < now.steps - 0.5;
    if (own !== this.own) {
      this.own = own;
      this.held.set(own?.idle ?? PLAIN);
      this.spring.still();
    }
    Object.assign(now, s);
    if (!anew) return;
    // After a whirl it looks the way it did before.
    const turns = 360 * Math.round((this.held[AT.spin] as number) / 360);
    this.held[AT.spin] = (this.held[AT.spin] as number) - turns;
    if (own) nearest(this.held, this.course?.poses[0] ?? (s.state === 'dodge' ? own.dash : own.idle));
    this.began.set(this.held);
  }

  /** After the mixer and the clip's own skeleton: writes the bones. `dt` in seconds, 0 holds everything. */
  readonly write = (dt: number): void => {
    const { signs, late, drawn, held } = this;
    const calm = this.calm();
    this.clock += dt;
    this.share += clamp((signs.state === 'dead' ? 0 : 1) - this.share, dt / FALLS);
    if (this.share <= 0) {
      this.feet.reset();
      this.trail?.update(dt, calm);
      return;
    }
    const speed = Math.hypot(signs.vx, signs.vz);
    this.hangs(dt, calm);
    this.pose(dt, speed, calm);
    this.steps(dt);
    drawn.set(held);
    this.walks(drawn, speed);
    if (!calm) {
      const { loose } = this;
      const body = 0.35 + 0.65 * loose;
      add(drawn, AT.hipsY, late.hips.value * body);
      add(drawn, AT.spineY, (late.hips.value + late.chest.value) * 0.5 * body);
      add(drawn, AT.chestY, late.chest.value * body);
      add(drawn, AT.headY, late.head.value);
      add(drawn, AT.gripY, late.chest.value * loose);
      add(drawn, AT.shaftY, late.shaft.value * loose);
      if (this.own === STYLES.halberd) {
        // Left behind by a turn to the left it would hide behind the body: it goes round in front of it, up and out.
        const round = Math.min(1, Math.max(0, -late.shaft.value - 12) / 40) * loose * Math.min(1, speed / 3);
        add(drawn, AT.shaftY, ROUND.back * round);
        add(drawn, AT.shaftP, ROUND.up * round);
        add(drawn, AT.gripH, ROUND.high * round);
        add(drawn, AT.gripD, ROUND.out * round);
      }
      add(drawn, AT.shaftP, late.tips.value * loose);
      add(drawn, AT.hipsP, late.pitch.value * 0.35 * body);
      add(drawn, AT.spineP, late.pitch.value * 0.75 * body);
      add(drawn, AT.chestP, late.pitch.value * body);
      add(drawn, AT.headP, late.pitch.value * 0.25 * body);
      add(drawn, AT.hipsR, late.roll.value * 0.5);
      add(drawn, AT.spineR, late.roll.value * 0.8);
      add(drawn, AT.chestR, late.roll.value);
      add(drawn, AT.ahead, late.ahead.value);
      add(drawn, AT.aside, late.aside.value);
      add(drawn, AT.sink, late.dip.value);
      if (speed < SLOW && signs.state === 'idle') this.breathes(drawn);
    }
    this.solver.write(drawn, this.feet.out, this.feet.bob, this.own?.hold ?? null, this.share);
    this.trail?.update(dt, calm);
  };

  /** Turning, setting off and braking pull on everything that has weight. */
  private hangs(dt: number, calm: boolean): void {
    const { signs, late } = this;
    if (Number.isNaN(this.facing)) this.facing = signs.facing;
    const turned = (signs.facing - this.facing - TAU * Math.round((signs.facing - this.facing) / TAU)) * DEG;
    this.facing = signs.facing;
    const [dx, dz] = [signs.vx - this.wasX, signs.vz - this.wasZ];
    this.wasX = signs.vx;
    this.wasZ = signs.vz;
    if (dt <= 0) return;
    const at = this.course ? phaseAt(signs.steps, ...this.phases()) : Number.NaN;
    const loose = Number.isNaN(at) || at > 2.3 ? 1 : at < 0.25 ? 1 - at * 4 : at < 2 ? 0 : (at - 2) / 0.3;
    this.loose += (loose - this.loose) * (loose < this.loose ? 1 : 1 - Math.exp(-dt / 0.08));
    if (calm) {
      for (const s of Object.values(late)) s.rest();
      return;
    }
    for (const [s, most] of [
      [late.hips, 38],
      [late.chest, 58],
      [late.head, 22],
      [late.shaft, 75],
    ] as const) {
      s.value = clamp(s.value - turned, most);
      s.to(0, dt);
    }
    const [sin, cos] = [Math.sin(signs.facing), Math.cos(signs.facing)];
    // The dash throws the whole body by itself.
    const pulls = signs.state === 'dodge' ? 0 : 1;
    const ahead = clamp((dx * sin + dz * cos) * pulls, 9);
    const left = clamp((dx * cos - dz * sin) * pulls, 9);
    const brakes = ahead < 0;
    late.pitch.speed += ahead * (brakes ? 40 : 25);
    late.roll.speed -= left * 22;
    late.tips.speed += ahead * (brakes ? 30 : -16);
    late.ahead.speed -= ahead * (brakes ? 0.3 : 0.16);
    late.aside.speed -= left * 0.14;
    if (brakes) late.dip.speed -= ahead * 0.3;
    late.pitch.to(0, dt);
    late.roll.to(0, dt);
    late.tips.to(0, dt);
    late.ahead.value = clamp(late.ahead.to(0, dt), 0.16);
    late.aside.value = clamp(late.aside.to(0, dt), 0.1);
    late.dip.to(0, dt);
  }

  private phases(): readonly [number, number, number] {
    const { weapon, combo, attackSteps } = this.signs;
    return phasesOf(weapon, clampCombo(combo), attackSteps);
  }

  private pose(dt: number, speed: number, calm: boolean): void {
    const { signs, held, began, goal, own, course } = this;
    const { state, steps } = signs;
    if (course) {
      follow(held, course, began, steps, this.phases());
      this.spring.still();
      return;
    }
    const thrown = (pose: Pose, over: number) => {
      const k = 1 - (1 - Math.min(1, (steps + 1) / over)) ** 2;
      for (let i = 0; i < SIZE; i++)
        held[i] = (began[i] as number) + ((pose[i] as number) - (began[i] as number)) * k;
      this.spring.still();
    };
    if (state === 'dodge') {
      thrown(own?.dash ?? PLAIN_DASH, THROWN + 1);
      return;
    }
    if (state === 'hit' && steps < LETS_GO) {
      thrown(own?.hurt ?? PLAIN_HURT, THROWN);
      return;
    }
    const [stands, runs] = own ? [own.idle, own.run] : [PLAIN, PLAIN_RUN];
    const k = Math.min(1, speed / FAST);
    for (let i = 0; i < SIZE; i++)
      goal[i] = (stands[i] as number) + ((runs[i] as number) - (stands[i] as number)) * k;
    this.spring.to(held, goal, dt, speed > SLOW ? STARTS : SETTLES, calm ? CALM : DAMP);
  }

  private steps(dt: number): void {
    const { signs, feet, course, held } = this;
    const { state, steps } = signs;
    if (state === 'dodge') {
      feet.hang(dt, signs, DASH_FEET, 0, 1);
      return;
    }
    const stands = this.own?.stands ?? STANDS;
    let homes: Feet = stands;
    let quick = state === 'hit' ? 1 : 0;
    if (course) {
      const at = phaseAt(steps, ...this.phases());
      const spin = held[AT.spin] as number;
      if (course === HAMMER[2] && at > 0.8 && at < 2.3) {
        feet.hang(dt, signs, WHIRL_FEET, (spin / DEG) % TAU, 1);
        return;
      }
      homes = feetAt(course, at) ?? stands;
      quick = at < 2.4 ? 1 : 0;
    }
    feet.update(dt, signs, homes, quick);
  }

  /** The body answers its legs: the pelvis goes with the leg that swings, the chest against it, the hammer after both. */
  private walks(p: Pose, speed: number): void {
    const { feet } = this;
    const much = feet.going * Math.min(1, speed / 6);
    if (much < 0.01) return;
    // 1 with the right foot ahead, -1 with the left one.
    const lead = (behind: number) => Math.cos(TAU * (feet.phase - behind)) * much;
    const beat = (behind: number) => Math.cos(2 * TAU * (feet.phase - behind)) * much;
    add(p, AT.hipsY, 9 * lead(0));
    add(p, AT.hipsR, -4 * Math.sin(TAU * feet.phase) * much);
    add(p, AT.aside, -0.018 * Math.sin(TAU * feet.phase) * much);
    add(p, AT.spineY, -3 * lead(0.03));
    add(p, AT.chestY, -11 * lead(0.06));
    add(p, AT.chestR, 4 * Math.sin(TAU * (feet.phase - 0.05)) * much);
    add(p, AT.chestP, 2.4 * beat(0.1));
    add(p, AT.headP, -1.6 * beat(0.1));
    if (!this.own) return;
    add(p, AT.gripY, -9 * lead(0.09));
    add(p, AT.gripH, 0.016 * beat(0.16));
    add(p, AT.shaftY, -7 * lead(0.15));
    add(p, AT.shaftP, 4.5 * beat(0.22));
  }

  /** Standing: breath, the weight on one leg and then on the other, a look to the side, a new grip on the shaft. */
  private breathes(p: Pose): void {
    const t = this.clock;
    const breath = Math.sin(t * 1.9);
    const rests = Math.sin(t * 0.52) + 0.35 * Math.sin(t * 1.27);
    const looks = Math.max(0, Math.sin(t * 0.37 + 1) - 0.55) * Math.sin(t * 0.9) * 48;
    add(p, AT.sink, -0.006 * breath);
    add(p, AT.chestP, -1.5 * breath);
    add(p, AT.spineP, -0.7 * breath);
    add(p, AT.headY, looks);
    add(p, AT.headP, 0.8 * breath);
    add(p, AT.aside, 0.024 * rests);
    add(p, AT.hipsR, -2.2 * rests);
    add(p, AT.chestR, 2 * rests);
    add(p, AT.chestY, 1.6 * rests);
    if (!this.own) return;
    add(p, AT.gripH, 0.008 * Math.sin(t * 1.9 - 0.6));
    add(p, AT.shaftP, 1.8 * Math.sin(t * 1.9 - 1) + 1.4 * rests);
  }
}

const add = (p: Pose, i: number, by: number) => {
  p[i] = (p[i] as number) + by;
};
const clampCombo = (n: number) => Math.min(2, Math.max(0, n | 0)) as 0 | 1 | 2;
