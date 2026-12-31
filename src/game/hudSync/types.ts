import type { Outpost2ServiceHudStateContract } from '../../sim/content/contracts';
import type { DebriefBeaconsSnapshot, HubTelemetryWall } from '../../sim/npc/hubProgression';
import type { HubBountiesState, Sector1DeploymentOption, Sector1ThreatDossier } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { HudState } from '../contracts/hudState';
import type { HubCrewAnchor, HubOperatorAnchor } from '../contracts/shiftContact';
import type { OutpostPanelKind } from '../hud/index';
import type { StashPanelViewModel } from '../hud/stashPanel/types';

/** The outpost panels, which are told about changes instead of reading the HUD store. */
export interface OutpostHudTarget {
  readonly getActiveOutpostPanel?: () => OutpostPanelKind | null;
  updateStash(viewModel: StashPanelViewModel): void;
  updateBounties(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  updateTelemetryWall(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
}

export interface HudSyncOptions {
  loot?: import('../lootPresentation').LootDecisions;
  readonly getHubOperators?: () => readonly HubOperatorAnchor[] | undefined;
  readonly getHubCrew?: () => readonly HubCrewAnchor[] | undefined;
  readonly pointer?: { readonly x: number; readonly y: number; readonly inside: boolean };
  readonly alwaysShowHubNames?: () => boolean;
  readonly hud?: OutpostHudTarget | null;
  readonly seenBeatIds?: ReadonlySet<string> | readonly string[];
  readonly getEnemyNameplatesEnabled?: () => boolean;
}

export interface HudSync {
  /** Feeds events (damage numbers, barks) and returns the next HUD state patch. */
  build(
    sim: Sim,
    events: readonly SimEvent[],
    rig: CameraRig,
    focus: { x: number; z: number },
    viewport: { w: number; h: number },
    dt: number,
    outpostHud?: OutpostHudTarget | null,
  ): Partial<HudState>;
  /** Adds a line from outside the simulation (story). */
  bark(speaker: string, line: string): void;
  setOutpostHud?(hud: OutpostHudTarget | null): void;
  reset(): void;
}

/** Size of the canvas in CSS pixels. */
export interface Viewport {
  w: number;
  h: number;
}

export function isOutpostHudTarget(value: unknown): value is OutpostHudTarget {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as OutpostHudTarget).updateStash === 'function' &&
    typeof (value as OutpostHudTarget).updateBounties === 'function' &&
    typeof (value as OutpostHudTarget).updateTelemetryWall === 'function'
  );
}
