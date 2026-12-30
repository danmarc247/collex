/** What the parts of the roster share while the title screen is open. */

import type { ChassisProfileId } from '../../../../sim/systems';
import type { CharacterRosterState } from '../../../contracts/rosterStorage';
import type { Ui } from '../../ui';

export interface RosterView {
  readonly ui: Ui;
  readonly launch?: () => void;
  roster: CharacterRosterState;
  commit(index: number, change: (latest: CharacterRosterState) => CharacterRosterState): boolean;
  /** Slot whose new unit is being set up. */
  pendingCreateSlot: number | null;
  /** Slot whose deletion waits for a confirmation. */
  pendingDeleteSlot: number | null;
  draftCallsign: string;
  profileOpen?: boolean;
  draftProfile: ChassisProfileId;
  /** Builds the section again from this state. */
  render(): void;
}
