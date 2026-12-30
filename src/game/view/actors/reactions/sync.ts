/** What actorSync.ts tells the reactions of its figures: hits, deaths and arrivals, once a frame. */
import type { WeaponClass } from '../../../../sim/items';
import type { Sim } from '../../../../sim/world/sim';
import type { Actor } from '../actorState';
import type { HitSign } from './blow';
import { crashFrom } from './droneHits';
import { Arrivals, roomIn } from './wiring';

export class ReactionSync {
  /** What the player holds: a blade cuts, a blunt weapon throws. */
  weapon: WeaponClass | null | undefined;
  private nav: Sim['nav'] | null = null;
  private readonly room = roomIn(() => this.nav);
  private readonly arrivals = new Arrivals();
  private frameNo = 0;
  private dt = 0;

  frame(s: Pick<Sim, 'nav' | 'level'>, frameNo: number, dt: number): void {
    this.nav = s.nav;
    this.frameNo = frameNo;
    this.dt = dt;
    this.arrivals.frame(s.level, frameNo);
  }

  /** A figure was built for an enemy. */
  arrived(a: Actor, awake: boolean, x: number, z: number, focus: { x: number; z: number }): void {
    if (!this.arrivals.spawned(this.frameNo, awake, (x - focus.x) ** 2 + (z - focus.z) ** 2)) return;
    a.reactions?.spawned();
    a.floating?.spawned();
  }

  hit(a: Actor, e: HitSign & { readonly killed: boolean }): void {
    const yaw = a.rig.root.rotation.y;
    a.floating?.struck(e, yaw);
    if (e.killed) a.reactions?.killed(e, a.x, a.z, yaw, this.weapon ?? undefined, this.room);
    else a.reactions?.struck(e, yaw, this.weapon ?? undefined);
  }

  /** After place, turn and tilt of the frame are set. */
  alive(a: Actor, state: string, awake: boolean, max: number): void {
    a.reactions?.follow(state, awake, max);
    a.reactions?.place(a.rig.root);
    this.hang(a, state === 'frozen' ? 0 : this.dt, max);
  }

  /** The same for a corpse. Returns true when it lies still for good. */
  dead(a: Actor, elapsed: number): boolean {
    if (a.floating && a.kit) {
      const { x, z } = a.floating.way;
      const { crash } = a.floating;
      a.kit.die(elapsed, crashFrom(crash, x, z, a.rig.root.rotation.y, a.seed, a.floating.still));
    }
    if (!a.reactions) return false;
    const still = a.reactions.dead(elapsed);
    a.reactions.place(a.rig.root);
    return still;
  }

  private hang(a: Actor, dt: number, max: number): void {
    if (!a.floating || !a.tilt) return;
    const { root } = a.rig;
    a.floating.max = max;
    const { left, ahead = 0 } = a.tilt;
    // Only a body with ways of its own rises and falls by them (stance/fliers.ts).
    if (left === undefined) a.tilt.lift = 0;
    const yaw = root.rotation.y;
    a.floating.add(a.tilt, dt, yaw);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const x = a.x + a.floating.x + (left ?? 0) * c + ahead * s;
    root.position.set(x, a.tilt.lift, a.z + a.floating.z + ahead * c - (left ?? 0) * s);
  }
}
