/** What the item cells of the paperdoll and of the bag need from the panel. */

import type { ItemSlot } from '../../../sim/items';
import type { HudIntents } from '../state';
import type { Ui } from '../ui';
import type { SocketDrawer } from './socketDrawer';

/** The item under the pointer or focus: one from the bag, or the one worn in a slot. */
export type Inspected = { kind: 'bag' | 'slot'; id: number; slot?: ItemSlot } | null;

export interface CellActions {
  readonly ui: Ui;
  readonly intents: HudIntents;
  readonly sockets: SocketDrawer;
  inspect(target: Inspected): void;
  hover(target: Inspected): void;
  leaveBagItem(id: number): void;
}
