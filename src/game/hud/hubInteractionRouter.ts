/**
 * Live Outpost-04 Hub interaction & Calibration Bench router (`src/game/hud/hubInteractionRouter.ts`).
 *
 * Bridges the pure simulation NPC dialogue/activity router (`src/sim/npc/hubInteractionRouter.ts`),
 * Hub keyboard shortcuts (`V/C/B/T/P`), and Dr. Maren Solis's Calibration Bench respec modal
 * (`src/game/hud/stations/calibrationBench.ts`) without any Three.js or WebGPU imports.
 */
import { noActions } from '../../sim/actions';
import type { Currencies } from '../../sim/items/types';
import type { StationKind } from '../../sim/level/schema';
import {
  type HubOperatorId,
  type HubStationActivity,
  resolveOperatorInteraction,
} from '../../sim/npc/hubInteractionRouter';
import type { Sim } from '../../sim/sim';
import { step } from '../../sim/step';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  type ChassisProfileModifiers,
  getActiveChassisProfile,
  getActiveChassisProfileModifiers,
  getChassisRespecCost,
  normalizeCharacterLevel,
} from '../../sim/systems/chassisProfiles';
import {
  authorizeSector1KrollTransit,
  completeSector1PreExitBriefing,
  getSector1Progress,
  signSector1TelemetrySeal,
} from '../../sim/systems/flow';
import { Inventory, Run } from '../../sim/traits';
import type { Narrator } from '../contracts/narrator';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
} from '../contracts/outpostSnapshots';
import { type RosterStorageLike, updateActiveSlotChassisProfile } from '../contracts/rosterStorage';
import { resolveGreetingKnot } from '../story/table';
import type { HubShortcutTarget } from './hubShortcuts';
import type { Hud } from './index';
import type { CalibrationBenchCallbacks, CalibrationBenchViewModel } from './stations/calibrationBench';

export type HubRouterShortcutTarget = HubShortcutTarget | 'bounties' | 'telemetry';

export const ACTIVITY_TO_STATION: Readonly<Record<HubStationActivity, HubOperatorId>> = Object.freeze({
  shop_merchant: 'merchant',
  bench_calibration: 'gaffer',
  board_bounties: 'supervisor',
});

const SECTOR1_ZONES_BY_CLEAR_COUNT = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;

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

export interface PendingOperatorFallback {
  readonly station: HubOperatorId;
  readonly activity: HubStationActivity;
  readonly fromShortcut: boolean;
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
        | 'updateTelemetryWall'
      >
    >;
  readonly openStationPanel: (station: StationKind, openedByShortcut: boolean) => void;
  readonly isHubActive?: () => boolean;
  readonly seenBeatIds?: Set<string>;
  readonly clearedZones?: Set<string>;
  readonly greetOperator?: (station: StationKind, inkKnot?: string) => void;
  readonly narrator?: Narrator | null;
  readonly onBark?: (speaker: string, line: string) => void;
  readonly hasActiveConversation?: () => boolean;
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
  openActivity(activity: HubStationActivity, openedByShortcut?: boolean): void;
  openHubStation(station: StationKind, openedByShortcut: boolean): void;
  handleShortcutTarget(target: HubRouterShortcutTarget): void;
  syncConversationHandoff(activeConversation: unknown): void;
  clearPendingFallback(): void;
  getPendingFallback(): PendingOperatorFallback | null;
  applyChassisRespec(profileId: ChassisProfileId): CalibrationRespecResult;
}

export function isHubOperator(station: StationKind): station is HubOperatorId {
  return station === 'merchant' || station === 'gaffer' || station === 'supervisor';
}

/**
 * Builds the live `CalibrationBenchViewModel` snapshot from the simulation's
 * active Chassis Profile, current Unit Level, and Scrip balance.
 */
export function buildCalibrationBenchViewModel(
  sim: Sim,
  statusMessage: string | null = null,
): CalibrationBenchViewModel {
  const run = sim.world.get(Run);
  const inv = sim.world.get(Inventory);
  const activeProfileId = getActiveChassisProfile(sim);
  return {
    activeProfileId,
    selectedProfileId: activeProfileId,
    unitLevel: normalizeCharacterLevel(run?.level ?? 1),
    scrip: Math.max(0, Math.floor(inv?.currencies.scrip ?? 0)),
    statusMessage,
  };
}

/**
 * Executes a live Calibration Bench Chassis Profile respec against `sim` and `rosterStorage`:
 *  - Verifies the player is inside the Hub (`run.scene === 'hub'`) and switching profiles.
 *  - Dispatches `{ type: 'respec_chassis', profileId }` into `step(sim, actions)` so Scrip
 *    deduction and `setActiveChassisProfile` + `syncChassisProfileStats` happen inside `src/sim`.
 *  - Syncs `updateActiveSlotChassisProfile(profileId, storage)` after the sim confirms the switch.
 */
export function applyCalibrationBenchRespec(options: {
  readonly sim: Sim;
  readonly profileId: ChassisProfileId;
  readonly storage?: RosterStorageLike | null;
}): CalibrationRespecResult {
  const { sim, profileId, storage } = options;
  const run = sim.world.get(Run);
  const inv = sim.world.get(Inventory);
  const previousProfileId = getActiveChassisProfile(sim);
  const unitLevel = normalizeCharacterLevel(run?.level ?? 1);
  const scripCost = getChassisRespecCost(unitLevel);
  const availableScrip = Math.max(0, Math.floor(inv?.currencies.scrip ?? 0));

  if (!Object.hasOwn(CHASSIS_PROFILES, profileId)) {
    return {
      ok: false,
      reason: 'invalid_profile',
      previousProfileId,
      nextProfileId: previousProfileId,
      unitLevel,
      scripCost,
      free: scripCost === 0,
      remainingScrip: availableScrip,
      modifiers: null,
    };
  }

  if (run?.scene !== 'hub') {
    return {
      ok: false,
      reason: 'outside_hub',
      previousProfileId,
      nextProfileId: previousProfileId,
      unitLevel,
      scripCost,
      free: scripCost === 0,
      remainingScrip: availableScrip,
      modifiers: null,
    };
  }

  if (previousProfileId === profileId) {
    return {
      ok: false,
      reason: 'already_active',
      previousProfileId,
      nextProfileId: profileId,
      unitLevel,
      scripCost,
      free: scripCost === 0,
      remainingScrip: availableScrip,
      modifiers: null,
    };
  }

  if (scripCost > 0 && availableScrip < scripCost) {
    return {
      ok: false,
      reason: 'insufficient_funds',
      previousProfileId,
      nextProfileId: previousProfileId,
      unitLevel,
      scripCost,
      free: false,
      remainingScrip: availableScrip,
      modifiers: null,
    };
  }

  const actions = noActions();
  actions.commands.push({ type: 'respec_chassis', profileId });
  step(sim, actions);

  const nextProfileId = getActiveChassisProfile(sim);
  const remainingScrip = Math.max(0, Math.floor(sim.world.get(Inventory)?.currencies.scrip ?? 0));
  if (nextProfileId !== profileId) {
    return {
      ok: false,
      reason: scripCost > 0 && remainingScrip < scripCost ? 'insufficient_funds' : 'outside_hub',
      previousProfileId,
      nextProfileId,
      unitLevel,
      scripCost,
      free: scripCost === 0,
      remainingScrip,
      modifiers: null,
    };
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

/**
 * Creates the live Hub operator & Calibration Bench interaction router used by `createGame`.
 */
export function createHubInteractionRouter(deps: HubInteractionRouterDeps): HubInteractionRouter {
  const { sim, hud, openStationPanel } = deps;
  const seenBeatIds = deps.seenBeatIds ?? new Set<string>();
  const clearedZones = deps.clearedZones ?? new Set<string>();
  const isHubActive = deps.isHubActive ?? (() => sim.level.theme === 'hub');

  let pendingFallback: PendingOperatorFallback | null = null;
  let hadActiveConversation = false;

  const syncClearedZonesFromRun = (): void => {
    let hasSectorProgress = false;
    try {
      const progress = getSector1Progress(sim);
      if (progress?.zones) {
        hasSectorProgress = true;
        for (const zoneId of SECTOR1_ZONES_BY_CLEAR_COUNT) {
          if (progress.zones[zoneId]?.status === 'cleared') {
            clearedZones.add(zoneId);
          }
        }
      }
    } catch {
      hasSectorProgress = false;
    }

    if (!hasSectorProgress) {
      const clearedCount = sim.world.get(Run)?.sectorsCleared ?? 0;
      for (let i = 0; i < SECTOR1_ZONES_BY_CLEAR_COUNT.length && i < clearedCount; i++) {
        const zoneId = SECTOR1_ZONES_BY_CLEAR_COUNT[i];
        if (zoneId) clearedZones.add(zoneId);
      }
    }
  };

  const applyBeatSimSideEffects = (beatId: string): void => {
    let changed = false;
    if (beatId === 'supervisor_outpost2_authorization') {
      changed = authorizeSector1KrollTransit(sim).changed || changed;
    } else if (beatId === 'supervisor_outpost2_telemetry_seal') {
      changed = signSector1TelemetrySeal(sim).changed || changed;
    }
    const progress = getSector1Progress(sim);
    if (progress.krollTransitAuthorized && progress.telemetrySealSigned) {
      changed = completeSector1PreExitBriefing(sim).changed || changed;
    }
    if (changed) {
      deps.onPersist?.();
    }
  };

  const openCalibrationBench = (): boolean => {
    if (!isHubActive()) return false;
    pendingFallback = null;
    hud.updateCalibrationBench(buildCalibrationBenchViewModel(sim));
    hud.toggleCalibrationBench(true);
    return true;
  };

  const openStash = (): boolean => {
    if (!isHubActive()) return false;
    pendingFallback = null;
    hud.updateStash?.(buildStashPanelViewModel(sim));
    hud.toggleStash?.(true);
    return true;
  };

  const openBounties = (): boolean => {
    if (!isHubActive()) return false;
    pendingFallback = null;
    if (hud.updateBounties) {
      const snap = buildHubBountiesSnapshot(sim);
      hud.updateBounties(snap.state, snap.dossier, snap.wings);
    }
    hud.toggleBounties?.(true);
    return true;
  };

  const openTelemetryWall = (): boolean => {
    if (!isHubActive()) return false;
    pendingFallback = null;
    if (hud.updateTelemetryWall) {
      const snap = buildTelemetryWallSnapshot(sim, seenBeatIds);
      hud.updateTelemetryWall(snap.wall, snap.debriefs);
    }
    hud.toggleTelemetryWall?.(true);
    return true;
  };

  const greetWithKnot = (station: StationKind, inkKnot?: string): void => {
    const hubDepth = sim.world.get(Run)?.depth ?? 0;
    const resolvedKnot =
      inkKnot ?? (isHubActive() ? (resolveGreetingKnot(station, hubDepth) ?? undefined) : undefined);
    if (deps.greetOperator) {
      deps.greetOperator(station, resolvedKnot);
      return;
    }
    if (!deps.narrator) return;
    const greetFn = deps.narrator.greet as (
      s: Sim,
      st: StationKind,
      knot?: string,
    ) => readonly { speaker: string; line: string }[];
    const lines = resolvedKnot !== undefined ? greetFn(sim, station, resolvedKnot) : greetFn(sim, station);
    for (const l of lines ?? []) {
      deps.onBark?.(l.speaker, l.line);
    }
  };

  const hasConversation = (): boolean => {
    if (deps.hasActiveConversation) return deps.hasActiveConversation();
    return Boolean(deps.narrator?.conversation?.());
  };

  const openActivity = (activity: HubStationActivity, openedByShortcut = false): void => {
    if (activity === 'bench_calibration') {
      openCalibrationBench();
      return;
    }
    if (activity === 'board_bounties') {
      openBounties();
      return;
    }
    openStationPanel(ACTIVITY_TO_STATION[activity], openedByShortcut);
  };

  const openHubStation = (station: StationKind, openedByShortcut: boolean): void => {
    if (isHubActive() && isHubOperator(station)) {
      syncClearedZonesFromRun();
      const resolution = resolveOperatorInteraction(station, {
        seenBeatIds,
        clearedZones,
        deaths: sim.world.get(Run)?.deaths ?? 0,
      });
      if (resolution.mode === 'dialogue') {
        seenBeatIds.add(resolution.beat.id);
        applyBeatSimSideEffects(resolution.beat.id);
        const fallbackStation = ACTIVITY_TO_STATION[resolution.fallbackActivity];
        greetWithKnot(station, resolution.beat?.inkKnot);
        if (hasConversation()) {
          pendingFallback = {
            station: fallbackStation,
            activity: resolution.fallbackActivity,
            fromShortcut: openedByShortcut,
          };
          deps.onPlayAudio?.('open');
        } else {
          pendingFallback = null;
          openActivity(resolution.fallbackActivity, openedByShortcut);
        }
        return;
      }
      pendingFallback = null;
      openActivity(resolution.activity, openedByShortcut);
      return;
    }

    pendingFallback = null;
    openStationPanel(station, openedByShortcut);
    greetWithKnot(station);
  };

  const handleShortcutTarget = (target: HubRouterShortcutTarget): void => {
    switch (target) {
      case 'merchant':
        openHubStation('merchant', true);
        break;
      case 'gaffer':
        openHubStation('gaffer', true);
        break;
      case 'supervisor':
        openHubStation('supervisor', true);
        break;
      case 'bounties':
        openBounties();
        break;
      case 'stash':
        openStash();
        break;
      case 'telemetry':
        openTelemetryWall();
        break;
      case 'proving_bay':
        deps.onCycleProvingMode?.();
        break;
      default:
        break;
    }
  };

  const syncConversationHandoff = (activeConversation: unknown): void => {
    if (activeConversation !== null && activeConversation !== undefined) {
      hadActiveConversation = true;
      return;
    }
    if (!hadActiveConversation) return;
    hadActiveConversation = false;
    if (pendingFallback === null) return;
    const next = pendingFallback;
    pendingFallback = null;
    if (isHubActive()) {
      openActivity(next.activity, next.fromShortcut);
    }
  };

  const applyChassisRespec = (profileId: ChassisProfileId): CalibrationRespecResult => {
    const result = applyCalibrationBenchRespec({
      sim,
      profileId,
      storage: deps.storage,
    });
    if (!result.ok) {
      hud.updateCalibrationBench({
        activeProfileId: result.previousProfileId,
        selectedProfileId: result.previousProfileId,
        unitLevel: result.unitLevel,
        scrip: result.remainingScrip,
        statusMessage:
          result.reason === 'insufficient_funds'
            ? `INSUFFICIENT SCRIP: NEED ${result.scripCost} SCRIP (HAVE ${result.remainingScrip}).`
            : null,
      });
      deps.onPlayAudio?.('deny');
      return result;
    }

    const inv = sim.world.get(Inventory);
    if (inv) {
      deps.onScripChanged?.({ ...inv.currencies });
    }
    hud.updateCalibrationBench({
      activeProfileId: result.nextProfileId,
      selectedProfileId: result.nextProfileId,
      unitLevel: result.unitLevel,
      scrip: result.remainingScrip,
      statusMessage: `RECONFIGURED TO ${CHASSIS_PROFILES[result.nextProfileId].name.toUpperCase()}.`,
    });
    deps.onPlayAudio?.('equip');
    deps.onPersist?.();
    return result;
  };

  const calibrationCallbacks: CalibrationBenchCallbacks = {
    onApplyReconfiguration: (payload) => {
      const result = applyChassisRespec(payload.nextProfileId);
      if (!result.ok) {
        updateActiveSlotChassisProfile(result.previousProfileId, deps.storage);
      }
    },
    onClose: () => {
      deps.onCalibrationClose?.();
    },
  };

  if (deps.registerHudCallbacks !== false) {
    hud.setOutpostPanelCallbacks({ calibration: calibrationCallbacks });
  }

  return {
    calibrationCallbacks,
    openCalibrationBench,
    openStash,
    openBounties,
    openTelemetryWall,
    openActivity,
    openHubStation,
    handleShortcutTarget,
    syncConversationHandoff,
    clearPendingFallback: () => {
      pendingFallback = null;
    },
    getPendingFallback: () => pendingFallback,
    applyChassisRespec,
  };
}
