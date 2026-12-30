/**
 * What happens to a body without a skeleton: drones, and casters that hang in the air. A blow tips the whole
 * body and shoves it aside; one hard swing back, then it hangs still again. Entrances come from above.
 */
import type { HitSign } from './blow';
import { blow, readBlow } from './blow';
import type { Crash } from './deaths/wreck';
import { FALLS, heightOf } from './entrance';
import type { Feel } from './feel';
import { Spring } from './spring';

const TIP = new Spring(3.4, 0.3);
const SHOVE = new Spring(3, 0.5);
const CALM = new Spring(3, 0.999);
/** Radians and metres for the heaviest blow, and the most that blows add up to. */
const MOST = { tip: 0.85, shove: 0.34, dip: 0.2 } as const;
const LIMIT = 1.3;
const USUAL = [1, 1] as const;
/** The rig of a floating body drops this long, then dips below its height. */
const LAND = 0.35;

export interface Hang {
  /** Radians: nose down, and tipped to its right. */
  pitch: number;
  roll: number;
  /** Metres off its height. */
  lift: number;
  yaw?: number;
}

export class Floating {
  /** How its build takes a blow, null for the usual way. */
  feel: Feel | null = null;
  /** Metres aside, in the world. */
  x = 0;
  z = 0;
  /** Full health, 0 when unknown. */
  max = 0;
  /** Way of the last blow in the world. */
  readonly way = { x: 0, z: 0 };
  /** How it goes down, once it is dead. */
  readonly crash: Crash = { left: 0, ahead: 0, seed: 0, calm: false };
  /** Pitch, roll, aside left, aside ahead, dip, turn: place and speed each. */
  private readonly s = new Float64Array(12);
  private readonly hit = blow();
  private moves = false;
  private entered = -1;

  constructor(private readonly calm: () => boolean) {}

  get still(): boolean {
    return this.calm();
  }

  spawned(): void {
    if (!this.calm()) this.entered = 0;
  }

  struck(sign: HitSign, yaw: number): void {
    this.way.x = sign.dirX ?? 0;
    this.way.z = sign.dirZ ?? 0;
    const b = readBlow(this.hit, sign, yaw, this.max, undefined);
    const w = Math.max(b.weight, 0.35) * (this.calm() ? 0.25 : 1);
    const [tip, shove] = this.feel?.gives ?? USUAL;
    this.kick(0, b.ahead * w, MOST.tip * tip);
    this.kick(2, -b.left * w, MOST.tip * tip);
    this.kick(4, b.left * w, MOST.shove * shove);
    this.kick(6, b.ahead * w, MOST.shove * shove);
    // Straight from the front it goes whichever way it was turned last.
    if (this.feel?.spin && !this.calm()) this.kick(10, (b.left < 0 ? -1 : 1) * w, this.feel.spin);
    this.kick(8, -w, MOST.dip);
    this.moves = true;
  }

  private kick(at: number, share: number, most: number): void {
    const by = share * most;
    this.s[at] = Math.max(-most * LIMIT, Math.min(most * LIMIT, (this.s[at] as number) + by * 0.8));
    this.s[at + 1] = by * 8;
  }

  /** Adds itself to `hang`. `yaw`: where the body looks. `dt` 0 while it is frozen. */
  add(hang: Hang, dt: number, yaw: number): void {
    this.x = this.z = 0;
    if (this.entered >= 0) {
      this.entered += dt;
      hang.lift += heightOf('drop', this.entered);
      if (this.entered >= FALLS) {
        this.s[8] = -LAND;
        this.moves = true;
        this.entered = -1;
      }
    }
    if (!this.moves) return;
    const { s } = this;
    const calm = this.calm();
    let left = 0;
    for (let at = 0; at < s.length; at += 2) {
      (calm ? CALM : at < 4 ? (this.feel?.tip ?? TIP) : SHOVE).step(dt).settle(s, at);
      left += Math.abs(s[at] as number) + Math.abs(s[at + 1] as number) * 0.05;
    }
    if (left < 0.001) {
      s.fill(0);
      this.moves = false;
      return;
    }
    hang.pitch += s[0] as number;
    hang.roll += s[2] as number;
    hang.lift += s[8] as number;
    if (hang.yaw !== undefined) hang.yaw += s[10] as number;
    const c = Math.cos(yaw);
    const n = Math.sin(yaw);
    this.x = (s[4] as number) * c + (s[6] as number) * n;
    this.z = (s[6] as number) * c - (s[4] as number) * n;
  }
}
