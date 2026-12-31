import { readGalleryRuntime } from '../systems';
import { DODGE, PLAYER } from '../tuning';
import { cellAt, isLineClear } from '../world/nav';
import type { Sim } from '../world/sim';
import { STALL_DISTANCE_METERS } from './limits.data';
import { MarkWatch } from './marks';
import { steerAlongPath } from './steering';
import type { AutoplayBotState } from './types';
import type { BotView } from './view';

/** One more swing fits in before the way out has to start. */
const SWING_STEPS = 30;
/** Looks this far ahead (m) before it walks into a mark, and tries these turns (rad) to get around it. */
const AHEAD = 0.7;
/** A longer way out (m) is not worth it. */
const FAR_OUT = 3.5;
const ROLL_STEPS = 10;
/** On the way out of a mark without getting anywhere for this long. */
const BLOCKED_STEPS = 20;
const TURNS = [0.6, -0.6, 1.2, -1.2, 1.6, -1.6];

export class Tactics {
  readonly marks = new MarkWatch();
  private leaving: { x: number; z: number; steps: number } | null = null;
  constructor(
    readonly sim: Sim,
    readonly bot: AutoplayBotState,
  ) {}
  /** Spend a spare dash only along a clear straight segment, stopping short of the target. */
  travel(view: BotView): void {
    const { actions: a, px, pz, nearestEnemy, hazardCells } = view;
    const goal = this.bot.target;
    if (
      !goal ||
      a.dodge ||
      a.attack ||
      a.interact ||
      this.bot.crossing ||
      (nearestEnemy && (nearestEnemy.awake || nearestEnemy.dist < 12)) ||
      Math.hypot(a.moveX, a.moveZ) < 0.99
    )
      return;
    const distance = DODGE.distance;
    if ((goal.x - px) * a.moveX + (goal.z - pz) * a.moveZ < distance + 1.5) return;
    if (!isLineClear(this.sim.nav, px, pz, px + a.moveX * distance, pz + a.moveZ * distance)) return;
    for (let i = 1; i <= DODGE.steps; i++) {
      const x = px + (a.moveX * distance * i) / DODGE.steps,
        z = pz + (a.moveZ * distance * i) / DODGE.steps;
      if (hazardCells?.has(cellAt(this.sim.nav, x, z)) || this.marks.strikesIn(this.sim, x, z) !== null)
        return;
    }
    a.dodge = true;
  }
  steer(view: BotView, x: number, z: number): void {
    const { px, pz, floorHazards, hazardCells } = view;
    const goal = cellAt(this.sim.nav, x, z);
    const way = steerAlongPath(this.sim, px, pz, x, z, this.bot, goal, floorHazards, hazardCells);
    view.actions.moveX = way.moveX;
    view.actions.moveZ = way.moveZ;
  }

  rollThrough(view: BotView): void {
    const strikesIn = this.marks.strikesIn(this.sim, view.px, view.pz);
    if (strikesIn !== null && strikesIn <= ROLL_STEPS && view.canDodge) view.actions.dodge = true;
  }

  leaveMark(view: BotView): boolean {
    const { sim } = this;
    const strikesIn = this.marks.strikesIn(sim, view.px, view.pz);
    if (strikesIn === null) {
      this.leaving = null;
      return false;
    }
    const out = this.marks.wayOut(sim, view.px, view.pz, FAR_OUT, view.isRanged ? null : view.nearestEnemy);
    if (!out) return false;
    const walk = (out.dist / PLAYER.speed) * 60;
    if (view.canAttackNow && strikesIn > walk + SWING_STEPS) return false;
    // Something blocks the way out, such as a body or a prop. A person fights on.
    if (this.isBlocked(view.px, view.pz)) return false;
    this.bot.stallTicks = 0;
    const { actions } = view;
    actions.moveX = (out.x - view.px) / out.dist;
    actions.moveZ = (out.z - view.pz) / out.dist;
    actions.aimX = view.nearestEnemy?.x ?? out.x;
    actions.aimZ = view.nearestEnemy?.z ?? out.z;
    // Walking is enough when there is time for it.
    if (view.canDodge && walk > strikesIn - 6) actions.dodge = true;
    return true;
  }

  private isBlocked(x: number, z: number): boolean {
    const last = this.leaving;
    if (!last || Math.hypot(x - last.x, z - last.z) >= STALL_DISTANCE_METERS) {
      this.leaving = { x, z, steps: 0 };
      return false;
    }
    last.steps++;
    return last.steps > BLOCKED_STEPS;
  }

  /** Does not walk into a mark from outside: goes around it, or waits when there is no way around. */
  stayOut(view: BotView): void {
    const { actions, px, pz } = view;
    const { moveX, moveZ } = actions;
    const len = Math.hypot(moveX, moveZ);
    const ahead = { x: px + (moveX / len) * AHEAD, z: pz + (moveZ / len) * AHEAD };
    if (len < 0.01 || this.marks.strikesIn(this.sim, ahead.x, ahead.z) === null) return;
    actions.dodge = false;
    this.bot.stallTicks = 0;
    for (const turn of TURNS) {
      const x = moveX * Math.cos(turn) - moveZ * Math.sin(turn);
      const z = moveX * Math.sin(turn) + moveZ * Math.cos(turn);
      if (!this.isFree(px + (x / len) * AHEAD, pz + (z / len) * AHEAD)) continue;
      actions.moveX = x;
      actions.moveZ = z;
      return;
    }
    actions.moveX = 0;
    actions.moveZ = 0;
  }

  private isFree(x: number, z: number): boolean {
    const cell = cellAt(this.sim.nav, x, z);
    return cell >= 0 && this.sim.nav.walk[cell] === 1 && this.marks.strikesIn(this.sim, x, z) === null;
  }

  /** The light wall in front of the exit of the Triptych Monolith opens after three monoliths in order. */
  alignMonoliths(view: BotView): boolean {
    const puzzle = readGalleryRuntime(this.sim)?.triptych;
    if (!puzzle?.gate.blocksPath || !view.run.exitOpen) return false;
    const next = puzzle.requiredSequence[puzzle.nextSequenceIndex];
    const m = puzzle.monoliths.find(({ id }) => id === next);
    if (!m) return false;
    this.steer(view, m.x, m.z);
    if (Math.hypot(m.x - view.px, m.z - view.pz) > 1.6) return true;
    this.bot.stallTicks = 0;
    this.bot.interactToggle = !this.bot.interactToggle;
    view.actions.interact = this.bot.interactToggle;
    return true;
  }
}
