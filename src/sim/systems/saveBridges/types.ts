/** What a character file holds: as written (`ExtendedSaveData`) and with every field filled (`ResolvedSaveData`). */
import type { Outpost2HubStateContract, Sector2ProgressContract } from '../../content/contracts';
import type { Sector3ProgressContract } from '../../content/sector3Contracts';
import type { LoadoutPreset, OutpostServicesState, StashState } from '../../economy';
import type {
  InventoryState,
  ITEM_SLOTS,
  RarityPacingState,
  ResolvedSavedItem,
  WeaponRackState,
} from '../../items';
import type { HubTelemetryWall } from '../../npc/hubProgression';
import type { TrialId } from '../../world/provingTrials.data';
import type { SaveData } from '../../world/sim';
import type { ChassisProfileId } from '../chassisProfiles';
import type { HubBountiesState } from '../hubBounties';
import type { PrologueState } from '../prologueOnboarding';
import type { SkillLoadoutSaveSlots } from '../skills';
import type { ZoneSaveFields } from '../zoneSave';

export interface ResolvedInventoryState extends Omit<InventoryState, 'items' | 'equipped'> {
  items: ResolvedSavedItem[];
  equipped: Record<(typeof ITEM_SLOTS)[number], ResolvedSavedItem | null>;
}

export const OUTPOST2_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost2GateState = (typeof OUTPOST2_GATE_STATES)[number];

export interface SectorProgressSave {
  clearedZones: string[];
  floorCheckpoints: Record<string, number>;
  outpost2GateState: Outpost2GateState;
  krollTransitAuthorized: boolean;
  telemetrySealSigned: boolean;
}

export interface ExtendedSaveData extends SaveData, ZoneSaveFields {
  stash?: StashState;
  loadouts?: (LoadoutPreset | null)[];
  weaponRack?: WeaponRackState;
  hubBounties?: HubBountiesState;
  telemetryWall?: HubTelemetryWall;
  rarityPacing?: RarityPacingState;
  sectorProgress?: SectorProgressSave;
  sector1Progress?: SectorProgressSave;
  sector2Progress?: Sector2ProgressContract;
  sector3Progress?: Sector3ProgressContract;
  sectorProgressById?: Record<string, Record<string, unknown>>;
  sectorTransientStateById?: Record<string, Record<string, unknown>>;
  prologue?: PrologueState;
  seenBeatIds?: string[];
  unlockedLoreIds?: string[];
  chassisProfile?: ChassisProfileId;
  skillLoadout?: SkillLoadoutSaveSlots;
  /** The prompt about the first combination has shown. */
  comboHintSeen?: boolean;
  finaleBossDefeated?: boolean;
  outpostServices?: OutpostServicesState;
  outpost2Hub?: Outpost2HubStateContract;
  /** Finished chassis trials of the Proving Bay. */
  provingTrials?: TrialId[];
}

export interface ResolvedSaveData extends SaveData, ZoneSaveFields {
  inventory: ResolvedInventoryState;
  stash: StashState;
  loadouts: (LoadoutPreset | null)[];
  weaponRack: WeaponRackState;
  hubBounties: HubBountiesState;
  telemetryWall: HubTelemetryWall;
  rarityPacing: RarityPacingState;
  sectorProgress: SectorProgressSave;
  sector1Progress: SectorProgressSave;
  sector2Progress: Sector2ProgressContract;
  sector3Progress: Sector3ProgressContract;
  sectorProgressById: Record<string, Record<string, unknown>>;
  sectorTransientStateById: Record<string, Record<string, unknown>>;
  prologue: PrologueState;
  seenBeatIds: string[];
  unlockedLoreIds: string[];
  chassisProfile: ChassisProfileId;
  skillLoadout: SkillLoadoutSaveSlots;
  comboHintSeen?: boolean;
  finaleBossDefeated: boolean;
  outpostServices: OutpostServicesState;
  outpost2Hub: Outpost2HubStateContract;
  provingTrials: TrialId[];
}

export type SaveExtras = Pick<
  ExtendedSaveData,
  | 'stash'
  | 'loadouts'
  | 'weaponRack'
  | 'hubBounties'
  | 'telemetryWall'
  | 'rarityPacing'
  | 'sectorProgress'
  | 'sector1Progress'
  | 'sector2Progress'
  | 'sector3Progress'
  | 'sectorProgressById'
  | 'sectorTransientStateById'
  | 'prologue'
  | 'seenBeatIds'
  | 'unlockedLoreIds'
  | 'chassisProfile'
  | 'skillLoadout'
  | 'finaleBossDefeated'
  | 'outpostServices'
  | 'outpost2Hub'
>;
