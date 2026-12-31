/** What a click with the left button makes the hero do: walk, attack, pick up, talk. Some orders wait until he is there. */

import { observeTargets } from '../../sim/observations';
import { MANUAL_GEAR_PICKUP_RADIUS } from '../../sim/systems';
import type { Actions, Command } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { attackRange, type DropTarget, type Point } from './targets';

/** What lies under the cursor. */
export interface Hovered {
  readonly enemy: Point | null;
  readonly gear: DropTarget | null;
  readonly station: Point | null;
}

export interface ClickOrders {
  /**
   * The left button is held. An enemy or the ground is followed for as long as that lasts; items,
   * stations and the terminal need a fresh press. True when the hero attacks from where he stands.
   */
  hold(
    under: Hovered,
    ground: Point,
    button: { readonly pressed: boolean; readonly shift: boolean },
  ): boolean;
  /** Carries out the waiting order once the hero is close enough. */
  arrive(): void;
  /** Replace the current click order with a map destination. */
  travel(point: Point): void;
  /** Takes back walking and waiting. */
  cancel(): void;
  /** Click on the name of an item, with its position when the caller knows it. */
  pickUp(entityId: number, x?: number, z?: number): void;
}

/** Metres from which a clicked station opens at once, and at which a hero on the way there opens it. */
const STATION_REACH = { click: 3.2, arrive: 3.1 } as const;

type Goal = ({ readonly kind: 'station' } & Point) | ({ readonly kind: 'gear' } & DropTarget);

export function createClickOrders(deps: {
  sim: Sim;
  /** Where the hero is on screen. */
  focus: Readonly<Point>;
  actions: Actions;
  command(cmd: Command): void;
  /** Opens what stands next to the hero. */
  useStation(): void;
  /** Clicks on the terminal under the pointer. False when there is none. */
  clickTerminal(): boolean;
}): ClickOrders {
  const { sim, focus, actions, command } = deps;
  let resting = false;
  let goal: Goal | null = null;
  const destination: Point & { smooth?: boolean } = { x: 0, z: 0 };

  const distance = (p: Point): number => Math.hypot(p.x - focus.x, p.z - focus.z);
  const walkTo = (p: Point, next: Goal | null, smooth = false): void => {
    if (smooth) destination.smooth = true;
    else delete destination.smooth;
    destination.x = p.x;
    destination.z = p.z;
    actions.moveTo = destination;
    goal = next;
  };
  const cancel = (): void => {
    actions.moveTo = null;
    goal = null;
  };
  const pickUpNow = (dropEntityId: number): void => command({ type: 'pickup_item', dropEntityId });

  const placeOf = (entityId: number): Point | null => {
    for (const target of observeTargets(sim, 'gear')) if (target.id === entityId) return target;
    return null;
  };

  return {
    hold({ enemy, gear, station }, ground, { pressed, shift }) {
      if (pressed || enemy || shift) resting = false;
      if (shift) {
        cancel();
        return true;
      }
      if (enemy) {
        actions.aimX = enemy.x;
        actions.aimZ = enemy.z;
        if (distance(enemy) <= attackRange(sim)) {
          cancel();
          return true;
        }
        walkTo(enemy, null);
      } else if (gear && pressed) {
        if (distance(gear) <= MANUAL_GEAR_PICKUP_RADIUS) {
          pickUpNow(gear.entityId);
          cancel();
        } else walkTo(gear, { kind: 'gear', ...gear });
      } else if (station && pressed) {
        if (distance(station) <= STATION_REACH.click) {
          deps.useStation();
          cancel();
        } else walkTo(station, { kind: 'station', x: station.x, z: station.z });
      } else if (pressed && deps.clickTerminal()) cancel();
      else {
        // Camera follow shifts the ground point under a held pointer. Leave room to settle
        // before following it again. A fresh click can still take a single short step.
        resting = !pressed && distance(ground) < (resting ? 1.1 : 0.75);
        if (resting) cancel();
        else walkTo(ground, null, true);
      }
      return false;
    },
    arrive() {
      if (!goal) return;
      const reach = goal.kind === 'station' ? STATION_REACH.arrive : MANUAL_GEAR_PICKUP_RADIUS - 0.15;
      if (distance(goal) > reach) return;
      const reached = goal;
      cancel();
      if (reached.kind === 'station') deps.useStation();
      else pickUpNow(reached.entityId);
    },
    travel(point) {
      walkTo(point, null);
      actions.waypointTravel = true;
    },
    cancel,
    pickUp(entityId, x, z) {
      const at = x !== undefined && z !== undefined ? { x, z } : placeOf(entityId);
      if (at && distance(at) > MANUAL_GEAR_PICKUP_RADIUS) {
        walkTo(at, { kind: 'gear', entityId, ...at });
        return;
      }
      if (at && goal?.kind === 'gear') goal = null;
      pickUpNow(entityId);
    },
  };
}
