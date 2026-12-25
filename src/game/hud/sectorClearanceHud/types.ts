/** What the gauge shows, and its interface. */

import type { FloorDescentHudState, SectorClearanceHudInput } from '../../contracts/hudState';

export type { FloorDescentHudState, SectorClearanceHudInput };

export interface SectorClearanceHud {
  readonly el: HTMLElement;
  update(snap: SectorClearanceHudInput | null | undefined): void;
  setVisible(on: boolean): void;
  dispose(): void;
}
