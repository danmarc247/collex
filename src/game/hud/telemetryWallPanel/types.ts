/** Options and interface of the telemetry wall panel. */

import type { Outpost2ServiceHudStateContract } from '../../../sim/content/contracts';
import type { DebriefBeaconsSnapshot, HubTelemetryWall } from '../../../sim/npc/hubProgression';

export interface TelemetryWallPanelOptions {
  readonly onClose?: () => void;
  readonly root?: HTMLElement | null;
  readonly visible?: boolean;
}

export interface TelemetryWallPanel {
  readonly el: HTMLElement;
  update(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  setVisible(on: boolean): void;
  dispose(): void;
}
