/**
 * The simple player of the campaign measurement: leaves marked areas, attacks the nearest enemy, heals
 * below 40 %, puts on what is better and takes the open exit. Moving and fighting come from the autoplay bot.
 */

import { localSession } from '../../../../src/game/contracts/simTransport';
import { type Actions, noActions } from '../../../../src/sim/actions';
import { STALL_DISTANCE_METERS } from '../../../../src/sim/ai/autoplayBot/limits.data';
import { lookAround } from '../../../../src/sim/ai/autoplayBot/lookAround';
import { backtrack } from '../../../../src/sim/ai/autoplayBot/modes/backtrack';
import { fightNearbyEnemy, seekDistantEnemy } from '../../../../src/sim/ai/autoplayBot/modes/combat';
import { leaveFloorHazard } from '../../../../src/sim/ai/autoplayBot/modes/evade';
import { explore } from '../../../../src/sim/ai/autoplayBot/modes/explore';
import { extract } from '../../../../src/sim/ai/autoplayBot/modes/extract';
import { collectDrop } from '../../../../src/sim/ai/autoplayBot/modes/loot';
import { findIncomingProjectileThreat } from '../../../../src/sim/ai/autoplayBot/search';
import { createAutoplayBotState, observeEvents } from '../../../../src/sim/ai/autoplayBot/state';
import { steerAlongPath } from '../../../../src/sim/ai/autoplayBot/steering';
import type { AutoplayBotState } from '../../../../src/sim/ai/autoplayBot/types';
import type { BotView } from '../../../../src/sim/ai/autoplayBot/view';
import type { WeaponClass } from '../../../../src/sim/items';
import { cellAt } from '../../../../src/sim/nav';
import { UNOWNED_MARK } from '../../../../src/sim/systems/deathBlasts';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Clock, Health, Inventory, Position } from '../../../../src/sim/traits';
import { PLAYER } from '../../../../src/sim/tuning';
import { readGalleryRuntime } from '../../../../src/sim/zones/galleryRuntime';
import { equipBetter } from './gear';
import { MarkWatch } from './marks';

const HEAL_BELOW = 0.4;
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

export class ScriptedPlayer {
  readonly bot: AutoplayBotState = createAutoplayBotState();
  /** False: fights with the weapon alone. */
  skills = true;
  /** Comparison control. Ordinary attacks and projectile avoidance still run. */
  reactToMarks = true;
  onTick?: (events: readonly import('../../../../src/sim/events').SimEvent[]) => void;
  private marks = new MarkWatch();
  private bagSize = -1;
  /** Where it last got ahead on the way out of a mark, and the steps since. */
  private leaving: { x: number; z: number; steps: number } | null = null;

  constructor(
    readonly sim: SimInternal,
    readonly weapon: WeaponClass,
  ) {}

  /** Plays one simulation step. `before` may add to or change what the player does. */
  play(before?: (actions: Actions) => void): void {
    const actions = this.decide();
    before?.(actions);
    this.run(actions);
  }

  run(actions: Actions): void {
    const events = localSession(this.sim).stepFrame(actions);
    this.onTick?.(events);
    this.marks.observe(this.sim);
    observeEvents(this.sim, this.bot);
  }

  /** Walks to a place. True on arrival. */
  walkTo(x: number, z: number, near: number, commands: Actions['commands'] = []): boolean {
    const actions = noActions();
    const view = lookAround(this.sim, this.bot, actions);
    if (!view) return false;
    const there = Math.hypot(x - view.px, z - view.pz) <= near;
    if (!there && !backtrack(view)) this.steer(view, x, z);
    actions.commands = commands;
    this.run(actions);
    return there;
  }

  position(): { x: number; z: number } {
    return this.sim.player?.get(Position) ?? this.sim.level.start;
  }

  strikesIn(): number | null {
    if (!this.reactToMarks) return null;
    const { x, z } = this.position();
    return this.marks.strikesIn(this.sim, x, z);
  }

  /** Shows the player a mark no enemy owns. For tests. */
  watch(mark: Omit<Parameters<MarkWatch['add']>[0], 'entity'>): void {
    this.marks.add({ ...mark, entity: UNOWNED_MARK }, this.sim.world.get(Clock)?.tick ?? 0);
  }

  private steer(view: BotView, x: number, z: number): void {
    const { px, pz, floorHazards, hazardCells } = view;
    const goal = cellAt(this.sim.nav, x, z);
    const way = steerAlongPath(this.sim, px, pz, x, z, this.bot, goal, floorHazards, hazardCells);
    view.actions.moveX = way.moveX;
    view.actions.moveZ = way.moveZ;
  }

  private decide(): Actions {
    const { sim, bot } = this;
    const actions = noActions();
    const view = lookAround(sim, bot, actions);
    if (!view) return actions;
    this.useBag(actions);
    // Marks that never end would hold it for good.
    const pushing = view.pressing;
    if (this.reactToMarks && !pushing && this.leaveMark(view)) return actions;

    const dodge = view.canDodge;
    // The bot dodges at every wind-up. This player has the marks for that, and dodges only shots.
    view.canDodge = dodge && findIncomingProjectileThreat(sim, view.px, view.pz) !== null;
    const decided =
      leaveFloorHazard({ ...view, canDodge: dodge }) ||
      backtrack(view) ||
      this.fetchDrop(view) ||
      fightNearbyEnemy(view) ||
      collectDrop(view) ||
      this.alignMonoliths(view) ||
      extract(view) ||
      seekDistantEnemy(view);
    if (!decided) explore(view);
    const skill = this.skills && actions.attack;
    actions.skill1 = skill;
    actions.skill2 = skill;
    actions.skill3 = skill;
    actions.skill4 = skill;
    if (this.strikesIn() !== null) this.rollThrough(view);
    else if (this.reactToMarks && !pushing) this.stayOut(view);
    return actions;
  }

  /**
   * Goes on to a drop it is on the way to, unless an enemy has woken up. Otherwise a sleeping enemy behind
   * a wall draws it away as soon as it comes near, and the drop draws it back.
   */
  private fetchDrop(view: BotView): boolean {
    return this.bot.mode === 'LOOT' && !view.nearestEnemy?.awake && collectDrop(view);
  }

  /** One stim at a time, below 40 %. The bot would inject all of them at once. */
  private useBag(actions: Actions): void {
    const { sim } = this;
    actions.commands = actions.commands.filter((c) => c.type !== 'useStim');
    const h = sim.player?.get(Health);
    const inv = sim.world.get(Inventory);
    if (!h || !inv) return;
    if (inv.stims > 0 && h.hp < h.max * HEAL_BELOW && sim.p.stimSteps <= 0)
      actions.commands.push({ type: 'useStim' });
    const tick = sim.world.get(Clock)?.tick ?? 0;
    if (inv.items.length !== this.bagSize || tick % 120 === 0) {
      const put = equipBetter(sim, this.weapon);
      if (put.length === 0) this.bagSize = inv.items.length;
      actions.commands.push(...put);
    }
  }

  /** The way out is too far: goes on, and rolls through at the moment of the strike. */
  private rollThrough(view: BotView): void {
    const strikesIn = this.marks.strikesIn(this.sim, view.px, view.pz);
    if (strikesIn !== null && strikesIn <= ROLL_STEPS && view.canDodge) view.actions.dodge = true;
  }

  private leaveMark(view: BotView): boolean {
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
  private stayOut(view: BotView): void {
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
  private alignMonoliths(view: BotView): boolean {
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
