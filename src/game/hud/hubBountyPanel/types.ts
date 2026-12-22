/** Callbacks and interface of the dispatch and bounty board. */

import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../../sim/content/contracts';
import type {
  HubBountiesState,
  Sector1DeploymentOption,
  Sector1ThreatDossier,
} from '../../../sim/systems/hubBounties';

export type WingDeploymentOption = Sector1DeploymentOption;

export interface HubBountyPanelCallbacks {
  readonly onClaim?: (bountyId: string) => void;
  readonly onDeploySector2Zone?: (zoneId: Sector2ZoneIdContract) => void;
  readonly onClose?: () => void;
}

export interface HubBountyPanel {
  readonly el: HTMLElement;
  update(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  /** Outcome of the last claim; null hides the line. */
  setNotice(text: string | null): void;
  setVisible(on: boolean): void;
  dispose(): void;
}
