/** What the HUD knows about the operator on the line. */
import type { CastName, PartnerCallKind, PartnerId } from '../../sim/systems';

export interface PartnerRow {
  readonly id: PartnerId;
  /** Finished replays together. */
  readonly runs: number;
  readonly rank: number;
}

/** The offer at a gate. */
export interface PartnerDesk {
  readonly rows: readonly PartnerRow[];
  readonly highestRank: number;
  readonly chosen: PartnerId | null;
  /** Name of the Zone whose run the chosen operator follows; null until one begins. */
  readonly boundTo: string | null;
}

export interface PartnerCallView {
  /** A new number is a new call. */
  readonly id: number;
  readonly operator: PartnerId;
  readonly kind: PartnerCallKind;
  /** Screen direction in eighths of a turn, clockwise from the right. */
  readonly side: number;
  readonly count: number;
  readonly cast: CastName | null;
}

export interface PartnerHudState {
  /** Null outside the outposts and before all 15 first clears. */
  readonly desk: PartnerDesk | null;
  readonly call: PartnerCallView | null;
}
