/**
 * How a minor enemy on two legs holds itself: weight low, chest ahead, hands ready, sudden instead of soft.
 * The simulation selects the state as for the clips (animate.ts); the clip stays for falls and for lying, and this layer
 * sets feet and body itself (footwork.ts, solver.ts). Only looks: no timing, reach or height of the simulation is read back.
 * openspec: art-direction-overhaul, minor-figure-look "Menacing stance".
 */
import { ENEMY_STATS } from '../../../../sim/tuning';
import type { EnemyAnimInput } from '../animate';
import type { CharacterRig } from '../character';
import { type Attack, recoverFrom, strikeAt, windUp } from './attack';
import { Footwork } from './footwork';
import { AT, blank, mix, PART_OF, type PerPart, type Pose } from './pose';
import { glitch, guard, snap, twitch } from './rhythm';
import type { StanceSheet } from './sheet';
import { PoseSolver } from './solver';
import { PoseSpring } from './spring';
import { CLIP_ONLY, STANCES, type StanceRole, sheetOf } from './table';
import { TEMPOS, type Tempo, walkIn } from './tempo';

/** What the layer needs to know of a figure in a frame. */
export type StanceSigns = Pick<
  EnemyAnimInput,
  'state' | 'steps' | 'awake' | 'speed' | 'attack' | 'windup' | 'staggerSteps'
>;

/** Clips that lie, sit or get up: the body belongs to them alone. */
const ON_THE_FLOOR: ReadonlySet<string> = new Set(['Lie_Idle', 'Sit_Chair_Idle', 'Spawn_Ground']);
/** Below this speed (m/s) it stands. */
const STANDS = 0.15;
/** Steps in which a hit or a death throws the body, and in which the death clip takes over. */
const THROWN = 2;
const FALLS = [5, 12] as const;
/** By how much the speed and the steps of two of a kind differ at most. */
const VARIES = 0.16;
/** Farthest turn of the head against the chest, degrees. */
const NECK = 80;
const RAD = Math.PI / 180;
/** Share of a step by which each part trails behind the hips. */
const TRAIL: PerPart = { hips: 0, spine: 0.03, chest: 0.07, head: 0.05, upper: 0.12, fore: 0.17 };

const add = (p: Pose, at: number, by: number) => {
  p[at] = (p[at] as number) + by;
};
const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export const isStanceRole = (kind: string | null): kind is StanceRole => kind !== null && kind in STANCES;

export class Stance {
  private readonly sheet: StanceSheet;
  private readonly solver: PoseSolver;
  /** The pose without the twitches, the one a state began with, and the one that is drawn. */
  private readonly held = blank();
  private readonly began = blank();
  private readonly drawn = blank();
  private readonly signs: StanceSigns = {
    state: 'idle',
    steps: 0,
    awake: false,
    speed: 0,
    attack: 0,
    windup: 0,
    staggerSteps: 1,
  };
  /** Metres in a skeleton unit, and the way it goes against the way it faces. Set before `follow`. */
  unit = 1;
  heading = 0;
  /** Metres to the player. Close attacks keep the weight over the planted feet. */
  playerDistance = Infinity;
  private readonly steps: Footwork;
  /** Its own speed against that of its kind. The simulation is not touched by it. */
  private readonly own: number;
  private readonly spring = new PoseSpring();
  private readonly rate: PerPart;
  /** The upper body as it was at the last tick of its tempo. */
  private readonly shown = blank();
  private tick = -1;
  /** Attacks begun: they take turns. */
  private turns: number;
  private clock = 0;
  private gaze = 0;
  private look = 0;
  private facing = Number.NaN;
  /** Where the body still points, as an angle in the world. */
  private body = 0;
  private fresh = true;
  private written = false;

  constructor(
    private readonly rig: Pick<CharacterRig, 'mesh' | 'current'>,
    private readonly role: StanceRole,
    private readonly seed: number,
    /** Side of its heavy arm: 1 left, -1 right. */
    private readonly heavy: 1 | -1 = -1,
    /** Reduced motion: the stance stays, everything that jerks or trails goes. */
    private readonly calm: () => boolean = () => false,
    /** The rhythm of its Sector. */
    private readonly tempo: Tempo = TEMPOS[0] as Tempo,
    /** The body it wears: some have a stance of their own. */
    kit: string | null = null,
  ) {
    this.sheet = sheetOf(role, kit);
    this.solver = new PoseSolver(rig.mesh.skeleton);
    // No two of a kind move alike: one is a little faster, one takes longer steps.
    this.own = 1 + (fractional(seed * 7.31) - 0.5) * VARIES;
    const walk = walkIn(this.sheet.walk, tempo.walk);
    const long = 1 + (fractional(seed * 3.77 + 0.4) - 0.5) * VARIES;
    this.steps = new Footwork(
      { ...walk, length: walk.length * long, lift: walk.lift * this.own },
      seed,
      heavy,
      this.sheet.idle[AT.split],
    );
    const { rate, settle } = this.sheet;
    const all = (tempo.settle / settle) * this.own;
    this.rate = {
      hips: rate.hips * all,
      spine: rate.spine * all,
      chest: rate.chest * all,
      head: rate.head * all,
      upper: rate.upper * all,
      fore: rate.fore * all,
    };
    this.turns = seed < 0.5 ? -1 : 0;
  }

  /** Once a frame. `gaze` is the way to the player against `facing`, in radians, 0 when there is none. */
  follow(s: Readonly<StanceSigns>, facing: number, gaze: number): void {
    if (s.state !== this.signs.state) {
      this.began.set(this.held);
      if (s.state === 'windup') this.turns++;
    }
    const own = this.signs as { -readonly [K in keyof StanceSigns]: StanceSigns[K] };
    own.state = s.state;
    own.steps = s.steps;
    own.awake = s.awake;
    own.speed = s.speed;
    own.attack = s.attack;
    own.windup = s.windup;
    own.staggerSteps = s.staggerSteps;
    this.gaze = gaze;
    if (Number.isNaN(this.facing)) this.body = facing;
    this.facing = facing;
  }

  /** After each update of the mixer, on bones that hold the clip alone again. `speed` 0: frozen, the pose stays as it is. */
  update(dt: number, speed: number): void {
    if (speed > 0) this.advance(dt * speed);
    const p = this.drawn;
    this.solver.read(
      (p[AT.torso] as number) >= 1 && (p[AT.armR] as number) >= 1 && (p[AT.armL] as number) >= 1,
    );
    if ((p[AT.torso] as number) < 1e-3 && (p[AT.armR] as number) < 1e-3) this.solver.plain();
    else this.solver.write(p, this.heavy, this.steps.feet, this.calm() ? 0 : this.steps.bob);
    this.written = true;
  }

  /** After the last layer that writes bones on top of this one. The clip is told from the layers by it. */
  seal(): void {
    this.solver.seal();
  }

  /** Gives the bones back to the clips, before the rig returns to its pool. */
  release(): void {
    if (this.written) this.solver.restore();
    this.written = false;
  }

  private advance(dt: number): void {
    this.clock += dt * this.own;
    const { held, signs } = this;
    const goal = this.pose();
    if (goal) {
      if (this.fresh) held.set(goal);
      else this.spring.update(held, goal, dt, this.rate, this.calm() ? 1 : this.tempo.damp);
      if (goal === CLIP_ONLY && (held[AT.torso] as number) < 0.01) held.set(goal);
    } else this.spring.still();
    this.fresh = false;
    this.drawn.set(held);
    const walks = signs.awake && (signs.state === 'chase' || signs.state === 'idle') && signs.speed >= STANDS;
    this.steps.update(
      dt,
      walks ? signs.speed / this.unit : 0,
      this.heading,
      held[AT.wide] as number,
      held[AT.split] as number,
    );
    const upright = signs.state !== 'dead' && (held[AT.torso] as number) > 0;
    if (upright) {
      this.live(dt);
      if (this.tempo.ticks && !this.calm()) this.cut();
      if (this.role === 'standin' && this.playerDistance < 1.3) {
        const close = Math.min(1, (1.3 - this.playerDistance) / 0.5);
        // Keep the coil and hand targets. Shorten only the positive hip drive.
        const ahead = this.drawn[AT.ahead] as number;
        if (ahead > 0) this.drawn[AT.ahead] = ahead * (1 - 0.8 * close);
      }
    }
  }

  /** The pose it moves to. Null when the state has put `held` in place by its step already. */
  private pose(): Pose | null {
    const { sheet, signs, held, began, tempo } = this;
    const { steps } = signs;
    const st = ENEMY_STATS[this.role];
    const { attacks } = sheet;
    const attack = attacks[Math.max(0, (signs.attack | 0) + this.turns) % attacks.length] as Attack;
    switch (signs.state) {
      case 'windup': {
        const x = Math.min(1, steps / Math.max(1, signs.windup > 0 ? signs.windup : st.windup));
        windUp(held, began, attack, x, sheet.coiled * this.own, tempo);
        return null;
      }
      case 'strike':
        strikeAt(held, began, attack, steps, st);
        return null;
      case 'recover':
        recoverFrom(held, attack, sheet.idle, steps, st, tempo);
        return null;
      case 'stagger':
        if (steps < Math.max(THROWN, signs.staggerSteps * 0.55)) {
          mix(held, began, sheet.hurt, Math.min(1, (steps + 1) / THROWN));
          return null;
        }
        return sheet.idle;
      case 'dead': {
        const [holds, over] = FALLS;
        if (steps < holds) mix(held, began, sheet.fall, Math.min(1, (steps + 1) / THROWN));
        else mix(held, sheet.fall, CLIP_ONLY, Math.min(1, (steps - holds) / (over - holds)));
        return null;
      }
      case 'frozen':
        return null;
      default:
        if (ON_THE_FLOOR.has(this.rig.current)) return CLIP_ONLY;
        if (!signs.awake) return sheet.dormant;
        if (signs.speed >= STANDS) return sheet.move;
        return !this.calm() && guard(this.clock, this.seed, sheet.shifts[0] * tempo.every)
          ? sheet.poise
          : sheet.idle;
    }
  }

  /** Eyes, twitches and the weight of the steps, on the pose that is drawn. */
  private live(dt: number): void {
    const { sheet, signs, drawn: p, seed, clock, heavy, tempo } = this;
    const calm = this.calm();
    const { state } = signs;
    const attacks = state === 'windup' || state === 'strike' || state === 'recover';
    const watches = signs.awake && state !== 'stagger';
    // Tables are written for a heavy right arm; the world is not mirrored.
    const side = -heavy;
    const wanted = watches ? clamp(this.gaze, sheet.gaze * RAD) : 0;
    this.look += (wanted - this.look) * (calm ? 1 : 1 - Math.exp(-dt / 0.05));
    const ahead = (p[AT.headY] as number) + (this.look / RAD) * side;
    p[AT.headY] = (p[AT.chestY] as number) + clamp(ahead - (p[AT.chestY] as number), NECK);
    const trail = sheet.late[0];
    const most = sheet.late[1];
    if (trail && !calm) {
      const quick = attacks ? 0.05 : trail;
      const off = clamp(wrap(this.body - this.facing), most * RAD) * Math.exp(-dt / quick);
      this.body = this.facing + off;
      add(p, AT.chestY, (off / RAD) * side);
      add(p, AT.spineY, (off / RAD) * 0.7 * side);
      add(p, AT.hipsY, (off / RAD) * 0.4 * side);
    }
    if (calm || !signs.awake || state === 'stagger') return;
    if (tempo.drift) {
      add(p, AT.sink, tempo.drift * (1 + Math.sin(clock * 1.9 + seed * 6)));
      add(p, AT.aside, tempo.drift * 1.3 * Math.sin(clock * 1.23 + seed * 9));
    }
    if (attacks) return;
    if (tempo.breaks) {
      // For a blink the head or an arm is where it does not belong.
      add(p, AT.headR, tempo.breaks * glitch(clock, seed));
      add(p, AT.chestY, tempo.breaks * 0.7 * glitch(clock, fractional(seed + 0.31)));
      add(p, AT.rfZ, tempo.breaks * 0.03 * glitch(clock, fractional(seed + 0.62)));
    }
    if (signs.speed < STANDS) {
      const { jerk } = sheet;
      const arms = jerk[3];
      // Breath: the only thing about it that is never quite still.
      const breath = sheet.shifts[2] * Math.sin((clock * 2.4) / Math.sqrt(tempo.every) + seed * 6);
      add(p, AT.chestP, breath);
      add(p, AT.spineP, breath * 0.5);
      // It stands on one leg, then on the other. The upper body answers against it.
      const leans = this.jerks(5);
      add(p, AT.aside, sheet.weight[0] * leans);
      add(p, AT.hipsR, -sheet.weight[1] * leans);
      add(p, AT.chestR, sheet.weight[1] * 0.8 * leans);
      add(p, AT.headY, jerk[0] * this.jerks(0));
      add(p, AT.headR, jerk[1] * this.jerks(1));
      add(p, AT.chestY, jerk[2] * this.jerks(2));
      add(p, AT.rfY, arms * this.jerks(3));
      add(p, AT.lfY, arms * this.jerks(4));
      return;
    }
    const { step } = sheet;
    const [over, tilts, sags] = sheet.tread ?? [sheet.weight[0], sheet.weight[1], 0];
    const turn = step[0];
    const rolls = step[1];
    const swing = step[3];
    const chest = this.swings('chest') * side;
    // The hips go over the foot that carries and drop on the other side.
    const carries = this.steps.carries * side;
    add(p, AT.aside, over * tempo.walk.weight * carries);
    add(p, AT.hipsR, tilts * tempo.walk.weight * carries);
    add(p, AT.hipsY, -turn * 0.5 * this.swings('hips') * side);
    // The shoulder on the side of the leg that is behind comes ahead, a moment after the hips.
    add(p, AT.spineR, rolls * 0.5 * this.swings('spine') * side);
    add(p, AT.chestY, turn * chest);
    add(p, AT.chestR, rolls * chest);
    // The foot comes down and the body goes on down for a moment.
    add(p, AT.chestP, step[2] * this.steps.impact);
    add(p, AT.sink, sags * this.steps.impact);
    const upper = swing * (this.swings('upper') * side);
    const fore = swing * 1.25 * (this.swings('fore') * side);
    add(p, AT.ruZ, upper);
    add(p, AT.rfZ, fore);
    add(p, AT.luZ, -upper);
    add(p, AT.lfZ, -fore);
  }

  /** Where the twitch number `n` of a standing body is, -1 to 1. */
  private jerks(n: number): number {
    const { sheet, tempo } = this;
    const { every, takes, still } = sheet.twitch;
    return twitch(
      this.clock,
      fractional(this.seed + n * 0.271),
      every * tempo.every,
      takes * tempo.quick,
      still,
    );
  }

  /** How far a part is in the swing of the steps, -1 to 1. */
  private swings(part: keyof PerPart): number {
    return snap(this.steps.lead(TRAIL[part]), this.sheet.hard);
  }

  /** The upper body moves only at the ticks of its tempo and is dead still between them. The blow itself is never cut. */
  private cut(): void {
    const { shown, drawn: p, signs } = this;
    const tick = Math.floor(this.clock * this.tempo.ticks);
    const free = signs.state === 'windup' || signs.state === 'strike' || signs.state === 'stagger';
    if (free || tick !== this.tick) shown.set(p);
    else for (let i = 0; i < p.length; i++) if (PART_OF[i] !== 'hips') p[i] = shown[i] as number;
    this.tick = tick;
  }
}

const fractional = (x: number) => x - Math.floor(x);
