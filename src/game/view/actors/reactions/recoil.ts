/**
 * The springs of a struck body. A blow puts them most of the way at once (hard onset), then they swing back and
 * a little past rest. Blows add up to a limit; each further one still moves the body. No three, no clock.
 */
import type { Blow } from './blow';
import { HEAVY } from './blow';
import type { Build } from './builds';
import { Spring } from './spring';

/** Place of each spring in the state: its place, then its speed. */
export const AT = {
  pitch: 0,
  roll: 2,
  twist: 4,
  nod: 6,
  tip: 8,
  armR: 10,
  armL: 12,
  jolt: 14,
  sink: 16,
} as const;
const SIZE = 18;
/** Share of a blow that shows in the very frame, and the speed that carries the rest. */
const ONSET = 0.82;
const CARRY = 9;
/** What the blows just before add to the weight of a blow, and seconds in which they are forgotten. */
const FLURRY = 0.32;
const FORGETS = 0.3;
/** What a light blow does with the body against its weight: it has to be seen from above, in a crowd. */
const LIGHT = { bend: 1.6, twist: 1.7, head: 1.9, most: 0.72 } as const;
/** Most a spring takes, as a multiple of the heaviest single blow. */
const MOST = 1.35;

const SPRINGS = {
  body: new Spring(3.2, 0.42),
  head: new Spring(4.2, 0.34),
  arm: new Spring(5, 0.4),
  plate: new Spring(8.5, 0.2),
  knees: new Spring(3.6, 0.62),
};
/** Reduced motion: slower to nothing and never past rest. */
const CALM = new Spring(3.2, 0.999);
/** What reduced motion leaves of a blow. */
export const CALM_SHARE = 0.25;

export class Recoil {
  readonly state = new Float64Array(SIZE);
  /** True while anything still moves. */
  active = false;
  /** Way the plates jump, in the figure's frame. */
  readonly way = { left: 0, ahead: 0 };
  private hits = 0;
  /** Blows of the last moments: a flurry drives it back like one heavy blow. */
  private pressure = 0;

  constructor(
    private readonly build: Build,
    private readonly seed: number,
  ) {}

  /** Side that is struck: 1 left, -1 right. A blow from straight ahead takes the sides in turn. */
  private sideOf(blow: Readonly<Blow>): 1 | -1 {
    if (Math.abs(blow.left) > 0.35) return blow.left < 0 ? 1 : -1;
    return (this.hits + (this.seed < 0.5 ? 1 : 0)) % 2 ? 1 : -1;
  }

  strike(blow: Readonly<Blow>, calm: boolean): void {
    const { build } = this;
    const weight = Math.min(1, blow.weight + this.pressure * FLURRY);
    this.pressure += blow.weight;
    const w = weight * (calm ? CALM_SHARE : 1);
    const heavy = weight >= HEAVY;
    const side = this.sideOf(blow);
    this.hits++;
    // Light: the struck side snaps back. Heavy: spine and head go with the blow.
    const bend = build.bend * (heavy ? w : Math.min(LIGHT.most, w * LIGHT.bend));
    const twist =
      build.twist * (heavy ? w * 0.7 : Math.min(LIGHT.most, w * LIGHT.twist)) * (blow.ahead > 0.35 ? -1 : 1);
    this.kick(AT.pitch, blow.ahead * bend, build.bend);
    this.kick(AT.roll, -blow.left * bend, build.bend);
    this.kick(AT.twist, side * twist, build.twist);
    this.kick(
      AT.nod,
      blow.ahead * build.head * (heavy ? w : Math.min(LIGHT.most, w * LIGHT.head)),
      build.head,
    );
    this.kick(AT.tip, (-blow.left - side * 0.35) * build.head * w, build.head);
    this.kick(side < 0 ? AT.armR : AT.armL, build.arm * Math.max(w, calm ? 0 : 1), build.arm);
    this.kick(AT.sink, build.sink * w * (heavy ? 1 : 0.4), build.sink);
    if (!calm) this.jolt(w, blow.left, blow.ahead);
    this.active = true;
  }

  /** Plates jump along a way of the figure. */
  jolt(share: number, left: number, ahead: number): void {
    this.way.left = left;
    this.way.ahead = ahead;
    this.kick(AT.jolt, this.build.jolt * share, this.build.jolt);
    this.active = true;
  }

  private kick(at: number, by: number, most: number): void {
    const s = this.state;
    const limit = most * MOST;
    const x = s[at] as number;
    // The nearer to the limit, the less is left to give in that direction.
    const room = by * x > 0 ? Math.max(0, 1 - Math.abs(x) / limit) : 1;
    s[at] = Math.max(-limit, Math.min(limit, x + by * ONSET * room));
    s[at + 1] = by * CARRY * room;
  }

  advance(dt: number, calm: boolean): void {
    if (!this.active) return;
    const s = this.state;
    this.pressure *= Math.exp(-dt / FORGETS);
    if (calm) {
      CALM.step(dt);
      for (let at = 0; at < SIZE; at += 2) CALM.settle(s, at);
    } else {
      const body = SPRINGS.body.step(dt);
      body.settle(s, AT.pitch);
      body.settle(s, AT.roll);
      body.settle(s, AT.twist);
      const head = SPRINGS.head.step(dt);
      head.settle(s, AT.nod);
      head.settle(s, AT.tip);
      const arm = SPRINGS.arm.step(dt);
      arm.settle(s, AT.armR);
      arm.settle(s, AT.armL);
      SPRINGS.plate.step(dt).settle(s, AT.jolt);
      SPRINGS.knees.step(dt).settle(s, AT.sink);
    }
    let left = 0;
    for (let i = 0; i < AT.jolt; i += 2)
      left += Math.abs(s[i] as number) + Math.abs(s[i + 1] as number) * 0.05;
    left += (Math.abs(s[AT.jolt] as number) + Math.abs(s[AT.sink] as number)) * 100;
    if (left < 0.1) this.rest();
  }

  rest(): void {
    this.state.fill(0);
    this.pressure = 0;
    this.active = false;
  }
}
