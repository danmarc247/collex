/** Public HUD and outpost panel contracts, independent of the store adapter. */
import type { Outpost2ServiceHudStateContract } from '../../sim/content/contracts';
import type { DebriefBeaconsSnapshot, HubTelemetryWall } from '../../sim/npc/hubProgression';
import type { HubBountiesState, Sector1DeploymentOption, Sector1ThreatDossier } from '../../sim/systems';
import type { HubBountyPanelCallbacks } from './hubBountyPanel';
import type { menuInput } from './menus/keyboard';
import type { OutpostPanelKind } from './overlayMachine';
import type { OptionsTabDefinition } from './settings';
import type { HudSlotWidget, HudSlotWidgetDescriptor } from './slotRegistry';
import type { StashPanelCallbacks, StashPanelViewModel } from './stashPanel';
import type { HudState } from './state';
import type { CalibrationBenchCallbacks, CalibrationBenchViewModel } from './stations/calibrationBench';

export interface OutpostPanelCallbacks {
  readonly stash?: StashPanelCallbacks;
  readonly bounty?: HubBountyPanelCallbacks;
  readonly telemetry?: { readonly onClose?: () => void };
  readonly calibration?: CalibrationBenchCallbacks;
}

export interface Hud {
  dispose(): void;
  /** True while a menu, panel or text field owns keyboard and mouse. */
  capturesInput(): boolean;
  /** True while a panel, map or the settings lie over the running game. A talk is not a panel. */
  panelOpen(): boolean;
  /** Gets the figure of the character screen ready. Call behind a loading screen. */
  prepareFigure(): Promise<void>;
  worldMapOpen(): boolean;
  menuAction(action: Parameters<typeof menuInput>[1], scroll?: Parameters<typeof menuInput>[3]): void;
  registerWidget(widget: HudSlotWidget<HudState>): () => void;
  listWidgets(): readonly HudSlotWidgetDescriptor[];
  registerOptionsTab(tab: OptionsTabDefinition): () => void;
  openDebug(): void;
  toggleInventory(open?: boolean): void;
  toggleSkillLoadout(open?: boolean): void;
  toggleTacticalMap(open?: boolean): void;
  toggleWorldAtlas(open?: boolean): void;
  toggleGuide?(open?: boolean): void;
  toggleStash(open?: boolean): void;
  toggleBounties(open?: boolean): void;
  toggleTelemetryWall(open?: boolean): void;
  toggleCalibrationBench(open?: boolean): void;
  updateStash(viewModel: StashPanelViewModel): void;
  updateBounties(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  /** Shows the outcome of a claim on the bounty board; null hides it. */
  setBountyNotice(text: string | null): void;
  updateTelemetryWall(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  updateCalibrationBench(viewModel: CalibrationBenchViewModel): void;
  setOutpostPanelCallbacks(callbacks: OutpostPanelCallbacks): void;
  getActiveOutpostPanel(): OutpostPanelKind | null;
}
