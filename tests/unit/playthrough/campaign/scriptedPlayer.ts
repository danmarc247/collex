import { Tactics } from '../../../../src/sim/autoplayBot/tactics';
/**
 * The simple player of the campaign measurement: leaves marked areas, attacks the nearest enemy, heals
 * below 40 %, puts on what is better and takes the open exit. Moving and fighting come from the autoplay bot.
 */

import { localSession } from '../../../../src/game/contracts/simTransport';
import { lookAround } from '../../../../src/sim/autoplayBot/lookAround';
import { backtrack } from '../../../../src/sim/autoplayBot/modes/backtrack';
import { fightNearbyEnemy, seekDistantEnemy } from '../../../../src/sim/autoplayBot/modes/combat';
import { leaveFloorHazard } from '../../../../src/sim/autoplayBot/modes/evade';
import { explore } from '../../../../src/sim/autoplayBot/modes/explore';
import { extract } from '../../../../src/sim/autoplayBot/modes/extract';
import { collectDrop } from '../../../../src/sim/autoplayBot/modes/loot';
import { findIncomingProjectileThreat } from '../../../../src/sim/autoplayBot/search';
import { createAutoplayBotState, observeEvents } from '../../../../src/sim/autoplayBot/state';
import type { AutoplayBotState } from '../../../../src/sim/autoplayBot/types';
import type { BotView } from '../../../../src/sim/autoplayBot/view';
import type { WeaponClass } from '../../../../src/sim/items';
import { UNOWNED_MARK } from '../../../../src/sim/systems/deathBlasts';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { type Actions, noActions } from '../../../../src/sim/world/actions';
import { Clock, Health, Inventory, Position } from '../../../../src/sim/world/traits';
import { equipBetter } from './gear';
import type { MarkWatch } from './marks';

const HEAL_BELOW = 0.4;
export class ScriptedPlayer {
  readonly bot: AutoplayBotState = createAutoplayBotState();
  /** False: fights with the weapon alone. */
  skills = true;
  /** Comparison control. Ordinary attacks and projectile avoidance still run. */
  reactToMarks = true;
  onTick?: (events: readonly import('../../../../src/sim/world/events').SimEvent[]) => void;
  private tactics: Tactics;
  private bagSize = -1;
  constructor(
    readonly sim: SimInternal,
    readonly weapon: WeaponClass,
  ) {
    this.tactics = new Tactics(sim, this.bot);
  }

  /** Plays one simulation step. `before` may add to or change what the player does. */
  play(before?: (actions: Actions) => void): void {
    const actions = this.decide();
    before?.(actions);
    this.run(actions);
  }

  run(actions: Actions): void {
    const events = localSession(this.sim).stepFrame(actions);
    this.onTick?.(events);
    this.tactics.marks.observe(this.sim);
    observeEvents(this.sim, this.bot);
  }

  /** Walks to a place. True on arrival. */
  walkTo(x: number, z: number, near: number, commands: Actions['commands'] = []): boolean {
    const actions = noActions();
    const view = lookAround(this.sim, this.bot, actions);
    if (!view) return false;
    const there = Math.hypot(x - view.px, z - view.pz) <= near;
    if (!there && !backtrack(view)) this.tactics.steer(view, x, z);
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
    return this.tactics.marks.strikesIn(this.sim, x, z);
  }

  /** Shows the player a mark no enemy owns. For tests. */
  watch(mark: Omit<Parameters<MarkWatch['add']>[0], 'entity'>): void {
    this.tactics.marks.add({ ...mark, entity: UNOWNED_MARK }, this.sim.world.get(Clock)?.tick ?? 0);
  }

  private decide(): Actions {
    const { sim, bot } = this;
    const actions = noActions();
    const view = lookAround(sim, bot, actions);
    if (!view) return actions;
    this.useBag(actions);
    // Marks that never end would hold it for good.
    const pushing = view.pressing;
    if (this.reactToMarks && !pushing && this.tactics.leaveMark(view)) return actions;

    const dodge = view.canDodge;
    // The bot dodges at every wind-up. This player has the marks for that, and dodges only shots.
    view.canDodge = dodge && findIncomingProjectileThreat(sim, view.px, view.pz) !== null;
    const decided =
      leaveFloorHazard({ ...view, canDodge: dodge }) ||
      backtrack(view) ||
      this.fetchDrop(view) ||
      fightNearbyEnemy(view) ||
      collectDrop(view) ||
      this.tactics.alignMonoliths(view) ||
      extract(view) ||
      seekDistantEnemy(view);
    if (!decided) explore(view);
    const skill = this.skills && actions.attack;
    actions.skill1 = skill;
    actions.skill2 = skill;
    actions.skill3 = skill;
    actions.skill4 = skill;
    if (this.strikesIn() !== null) this.tactics.rollThrough(view);
    else if (this.reactToMarks && !pushing) this.tactics.stayOut(view);
    return actions;
  }

  /**
   * Goes on to a drop it is on the way to, unless an enemy has woken up. Otherwise a sleeping enemy behind
   * a wall draws it away as soon as it comes near, and the drop draws it back.
   */
  private fetchDrop(view: BotView): boolean {
    return this.bot.mode === 'LOOT' && !view.nearestEnemy?.awake && collectDrop(view);
  }

  /** Keep the 40% healing threshold and wait for the cooldown. */
  private useBag(actions: Actions): void {
    const { sim } = this;
    actions.commands = actions.commands.filter((c) => c.type !== 'useStim');
    const h = sim.player?.get(Health);
    const inv = sim.world.get(Inventory);
    if (!h || !inv) return;
    if (!inv.stimCooldown && h.hp < h.max * HEAL_BELOW && sim.p.stimSteps <= 0)
      actions.commands.push({ type: 'useStim' });
    const tick = sim.world.get(Clock)?.tick ?? 0;
    if (inv.items.length !== this.bagSize || tick % 120 === 0) {
      const put = equipBetter(sim, this.weapon);
      if (put.length === 0) this.bagSize = inv.items.length;
      actions.commands.push(...put);
    }
  }

  /** The way out is too far: goes on, and rolls through at the moment of the strike. */
}
