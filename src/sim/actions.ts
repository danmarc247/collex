import type { Actions as Input, Command as Request } from '../shared/input';
import type { OutpostCraftOrder } from './economy/outpostServices/crafting/kit';
import type { ProvingMode } from './systems/provingBay/modes.data';

export type { DebugCommand, GodModeCommand, SceneId } from '../shared/input';
export type Command = Request<OutpostCraftOrder, ProvingMode>;
export type Actions = Input<Command>;

export function noActions(): Actions {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    attack: false,
    dodge: false,
    interact: false,
    openStation: null,
    skill1: false,
    skill2: false,
    skill3: false,
    skill4: false,
    moveTo: null,
    commands: [],
  };
}

export const emptyActions = noActions;

export function resetActions(actions: Actions): Actions {
  actions.moveX = 0;
  actions.moveZ = 0;
  actions.aimX = 0;
  actions.aimZ = 0;
  actions.attack = false;
  actions.dodge = false;
  actions.interact = false;
  actions.openStation = null;
  actions.skill1 = false;
  actions.skill2 = false;
  actions.skill3 = false;
  actions.skill4 = false;
  delete actions.waypointTravel;
  actions.moveTo = null;
  actions.commands.length = 0;
  return actions;
}
