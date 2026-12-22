/** View model, callbacks and interface of the stash panel. */

import type { LoadoutPreset } from '../../../sim/economy/loadouts';
import type { BulkScrapResult, QuickPrepSummary, StashItem, StashState } from '../../../sim/economy/stash';

export type StashData = StashState;

export type BulkScrapPreview =
  | BulkScrapResult
  | {
      readonly scripTally?: number;
      readonly scripPreview?: number;
      readonly scrappedCount?: number;
      readonly scrappedIds?: readonly number[];
      readonly scrappedItems?: readonly StashItem[];
      readonly skippedLockedIds?: readonly number[];
      readonly lockedProtectedCount?: number;
    };

export interface StashPanelViewModel {
  readonly stash: StashData;
  /** Items in the player's bag, each can be stored in the open tab. */
  readonly recovery?: readonly StashItem[];
  readonly bag?: readonly StashItem[];
  readonly presets: readonly (LoadoutPreset | null)[];
  readonly quickPrep: QuickPrepSummary;
  readonly bulkScrap?: BulkScrapPreview | null;
  readonly scrip?: number;
  readonly statusMessage?: string | null;
  /** Which outpost the player is in, 0 for the first. */
  readonly hubDepth?: number;
}

export interface StashPanelCallbacks {
  readonly onSelectTab?: (tab: number) => void;
  readonly onDeposit?: (itemId: number) => void;
  readonly onRecover?: (itemId: number) => void;
  readonly onWithdraw?: (tab: number, slot: number) => void;
  readonly onSaveLoadout?: (slot: number) => void;
  readonly onApplyLoadout?: (slot: number) => void;
  readonly onQuickPrep?: () => void;
  readonly onBulkScrap?: (quote: string) => void;
  readonly onClose?: () => void;
}

export interface StashPanel {
  readonly el: HTMLElement;
  update(viewModel: StashPanelViewModel): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  dispose(): void;
}
