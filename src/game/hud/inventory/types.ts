/** Interface of the inventory dialog. */

import type { Dialog } from '../dialog';
import type { HudState } from '../state';

export interface InventoryPanel {
  dialog: Dialog;
  update(s: HudState): void;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  dispose(): void;
}
