import type { Currencies } from '../../sim/items';
import type { StationKind } from '../../sim/level';
import { ACT2_OPERATOR_IDS } from '../../sim/npc/hubInteractionRouter';
import { observeInventory, observeRun } from '../../sim/observations';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  type ChassisProfileModifiers,
  getActiveChassisProfile,
  getActiveChassisProfileModifiers,
  getChassisRespecCost,
  normalizeCharacterLevel,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { HubShortcutTarget } from '../contracts/hubShortcuts';
import type { Narrator } from '../contracts/narrator';
import { type RosterStorageLike, updateActiveSlotChassisProfile } from '../contracts/rosterStorage';
import { localSession } from '../contracts/simTransport';
import type { Hud, OutpostPanelCallbacks } from '../hud/index';
import type { ExtendedStationActivityInput, PendingOperatorFallback } from './stationTalk';

export type HubBountyPanelCallbacks = NonNullable<OutpostPanelCallbacks['bounty']>;
export type CalibrationBenchCallbacks = NonNullable<OutpostPanelCallbacks['calibration']>;
type CalibrationBenchViewModel = Parameters<Hud['updateCalibrationBench']>[0];

export type HubRouterShortcutTarget = HubShortcutTarget | 'bounties';

export const SECTOR1_ZONES_BY_CLEAR_COUNT = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;

export type CalibrationRespecFailureReason =
  'outside_hub' | 'already_active' | 'insufficient_funds' | 'invalid_profile';

export interface CalibrationRespecResult {
  readonly ok: boolean;
  readonly reason: CalibrationRespecFailureReason | null;
  readonly previousProfileId: ChassisProfileId;
  readonly nextProfileId: ChassisProfileId;
  readonly unitLevel: number;
  readonly scripCost: number;
  readonly free: boolean;
  readonly remainingScrip: number;
  readonly modifiers: ChassisProfileModifiers | null;
}

export interface HubInteractionRouterDeps {
  readonly sim: Sim;
  readonly hud: Pick<
    Hud,
    'toggleCalibrationBench' | 'updateCalibrationBench' | 'setOutpostPanelCallbacks' | 'capturesInput'
  > &
    Partial<
      Pick<
        Hud,
        | 'toggleStash'
        | 'toggleBounties'
        | 'toggleTelemetryWall'
        | 'updateStash'
        | 'updateBounties'
        | 'setBountyNotice'
        | 'updateTelemetryWall'
      >
    >;
  readonly openStationPanel: (station: StationKind, openedByShortcut: boolean) => void;
  readonly training?: () => number;
  readonly isHubActive?: () => boolean;
  readonly seenBeatIds?: Set<string>;
  readonly clearedZones?: Set<string>;
  readonly greetOperator?: (station: StationKind, inkKnot?: string) => void;
  readonly narrator?: Narrator | null;
  readonly onBark?: (speaker: string, line: string) => void;
  readonly hasActiveConversation?: () => boolean;
  /** Shows a talk again that was closed here before its last answer. */
  readonly resumeTalk?: (station: StationKind) => boolean;
  /** Reached story ending, empty while the story runs; opens the closing talks in every outpost. */
  readonly storyEnding?: () => string;
  readonly onPlayAudio?: (sound: 'open' | 'close' | 'tab' | 'equip' | 'deny') => void;
  readonly onCycleProvingMode?: () => void;
  readonly onScripChanged?: (currencies: Currencies) => void;
  readonly onPersist?: () => void;
  readonly onCalibrationClose?: () => void;
  readonly storage?: RosterStorageLike | null;
  /** When false, skips calling `hud.setOutpostPanelCallbacks` automatically. Defaults to true. */
  readonly registerHudCallbacks?: boolean;
}

export interface HubInteractionRouter {
  readonly calibrationCallbacks: CalibrationBenchCallbacks;
  openCalibrationBench(): boolean;
  openStash(): boolean;
  openBounties(): boolean;
  openTelemetryWall(): boolean;
  openActivity(
    activity: ExtendedStationActivityInput,
    openedByShortcut?: boolean,
    sourceStation?: StationKind,
  ): void;
  openHubStation(station: StationKind, openedByShortcut: boolean): void;
  handleShortcutTarget(target: HubRouterShortcutTarget): void;
  syncConversationHandoff(activeConversation: unknown): void;
  /** The dialog was closed before the last answer: the service opens now, the talk comes back later. */
  postponeTalk(): void;
  clearPendingFallback(): void;
  getPendingFallback(): PendingOperatorFallback | null;
  applyChassisRespec(profileId: ChassisProfileId): CalibrationRespecResult;
}

export function isAct2Operator(station: StationKind): boolean {
  return (ACT2_OPERATOR_IDS as readonly string[]).includes(station);
}

/** Snapshot of the profile, level and Scrip balance. */
export function buildCalibrationBenchViewModel(
  sim: Sim,
  statusMessage: string | null = null,
): CalibrationBenchViewModel {
  const run = observeRun(sim);
  const inv = observeInventory(sim);
  const activeProfileId = getActiveChassisProfile(sim);
  return {
    activeProfileId,
    selectedProfileId: activeProfileId,
    unitLevel: normalizeCharacterLevel(run?.level ?? 1),
    scrip: Math.max(0, Math.floor(inv?.currencies.scrip ?? 0)),
    statusMessage,
    hubDepth: run?.depth ?? 0,
  };
}

/** Commit the profile to the roster only after the simulation accepts the respec. */
export function applyCalibrationBenchRespec(options: {
  readonly sim: Sim;
  readonly profileId: ChassisProfileId;
  readonly storage?: RosterStorageLike | null;
}): CalibrationRespecResult {
  const { sim, profileId, storage } = options;
  const run = observeRun(sim);
  const inv = observeInventory(sim);
  const previousProfileId = getActiveChassisProfile(sim);
  const unitLevel = normalizeCharacterLevel(run?.level ?? 1);
  const scripCost = getChassisRespecCost(unitLevel);
  const availableScrip = Math.max(0, Math.floor(inv?.currencies.scrip ?? 0));

  const fail = (
    reason: CalibrationRespecFailureReason,
    nextProfileId = previousProfileId,
    remainingScrip = availableScrip,
  ): CalibrationRespecResult => ({
    ok: false,
    reason,
    previousProfileId,
    nextProfileId,
    unitLevel,
    scripCost,
    free: scripCost === 0,
    remainingScrip,
    modifiers: null,
  });

  if (!Object.hasOwn(CHASSIS_PROFILES, profileId)) return fail('invalid_profile');
  if (run?.scene !== 'hub') return fail('outside_hub');
  if (previousProfileId === profileId) return fail('already_active', profileId);
  if (scripCost > 0 && availableScrip < scripCost) return fail('insufficient_funds');

  localSession(sim).transact({ type: 'respec_chassis', profileId });

  const nextProfileId = getActiveChassisProfile(sim);
  const remainingScrip = Math.max(0, Math.floor(observeInventory(sim)?.currencies.scrip ?? 0));
  if (nextProfileId !== profileId) {
    return fail(
      scripCost > 0 && remainingScrip < scripCost ? 'insufficient_funds' : 'outside_hub',
      nextProfileId,
      remainingScrip,
    );
  }

  const modifiers = getActiveChassisProfileModifiers(sim);
  updateActiveSlotChassisProfile(profileId, storage);

  return {
    ok: true,
    reason: null,
    previousProfileId,
    nextProfileId,
    unitLevel,
    scripCost,
    free: scripCost === 0,
    remainingScrip,
    modifiers,
  };
}
