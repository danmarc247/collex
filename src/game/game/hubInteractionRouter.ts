export {
  EXTENDED_ACTIVITY_TO_STATION,
  type ExtendedStationActivityInput,
  isHubOperator,
} from './stationTalk';

/** Live Outpost-04 Hub interaction & Calibration Bench router (`src/game/game/hubInteractionRouter.ts`). */
import type { Sector2ProgressionOps } from '../../sim/content/contracts';
import { getSectorOps } from '../../sim/content/registry';
import type { StationKind } from '../../sim/level';
import { resolveOperatorInteraction } from '../../sim/npc/hubInteractionRouter';
import { isStoryOver } from '../../sim/npc/postStoryCast';
import { observeInventory, observeRun } from '../../sim/observations';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  getOnboardingStage,
  getSector1Progress,
  noteStationVisit,
  shareStory,
} from '../../sim/systems';
import type { Command } from '../../sim/world/actions';
import { resolveGreetingKnot } from '../contracts/greetings';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
} from '../contracts/outpostSnapshots';
import { updateActiveSlotChassisProfile } from '../contracts/rosterStorage';
import { localSession } from '../contracts/simTransport';
import type { StashPanelCallbacks } from '../hud/stashPanel/types';
import {
  applyCalibrationBenchRespec,
  buildCalibrationBenchViewModel,
  type CalibrationBenchCallbacks,
  type CalibrationRespecResult,
  type HubBountyPanelCallbacks,
  type HubInteractionRouter,
  type HubInteractionRouterDeps,
  type HubRouterShortcutTarget,
  isAct2Operator,
  SECTOR1_ZONES_BY_CLEAR_COUNT,
} from './calibrationBench';
import {
  afterTalk,
  EXTENDED_ACTIVITY_TO_STATION,
  type ExtendedStationActivityInput,
  isHubOperator,
  nextStationTalk,
  ownPanelOf,
  type PendingOperatorFallback,
} from './stationTalk';
import { createTalkWatch, finishDebrief } from './talkWatch';

export {
  applyCalibrationBenchRespec,
  buildCalibrationBenchViewModel,
  type CalibrationRespecFailureReason,
  type CalibrationRespecResult,
  type HubInteractionRouter,
  type HubInteractionRouterDeps,
  type HubRouterShortcutTarget,
  isAct2Operator,
} from './calibrationBench';

export function createHubInteractionRouter(deps: HubInteractionRouterDeps): HubInteractionRouter {
  const { sim, hud, openStationPanel, training = () => 30 } = deps;
  const seenBeatIds = deps.seenBeatIds ?? new Set(sim.seenBeatIds);
  shareStory(sim, seenBeatIds, deps.storyEnding);
  const clearedZones = deps.clearedZones ?? new Set<string>();
  const isHubActive = deps.isHubActive ?? (() => sim.level.theme === 'hub');

  let pendingFallback: PendingOperatorFallback | null = null;
  const talkWatch = createTalkWatch(() => hud.capturesInput());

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
      const clearedCount = observeRun(sim)?.sectorsCleared ?? 0;
      for (let i = 0; i < SECTOR1_ZONES_BY_CLEAR_COUNT.length && i < clearedCount; i++) {
        const zoneId = SECTOR1_ZONES_BY_CLEAR_COUNT[i];
        if (zoneId) clearedZones.add(zoneId);
      }
    }

    try {
      const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
      const outpost2 = ops2?.getOutpost2HubHudState(sim);
      if (outpost2?.zoneClearances) {
        for (const [zoneId, status] of Object.entries(outpost2.zoneClearances)) {
          if (status === 'cleared') clearedZones.add(zoneId);
        }
      }
    } catch {
      // Optional sector2 progression adapter.
    }
  };

  const applyBeatSimSideEffects = (beatId: string): void => {
    if (localSession(sim).storyBeat(beatId)) deps.onPersist?.();
  };

  localSession(sim).restoreStory(seenBeatIds);

  const openCalibrationBench = (): boolean => {
    if (!isHubActive() || training() < 20) return false;
    pendingFallback = null;
    hud.updateCalibrationBench(buildCalibrationBenchViewModel(sim));
    hud.toggleCalibrationBench(true);
    return true;
  };

  const refreshBounties = (): void => {
    if (!hud.updateBounties) return;
    const snap = buildHubBountiesSnapshot(sim);
    const staged = Object.assign({}, snap.state, { onboardingStage: getOnboardingStage(sim) });
    hud.updateBounties(staged, snap.dossier, snap.wings, snap.outpost2, snap.hubDepth);
  };

  /** Runs one panel command without advancing the clock, then shows and saves the outcome at once. */
  const runHubCommand = (command: Command): boolean => {
    if (!isHubActive()) return false;
    const { ok } = localSession(sim).transact(command);
    const inv = observeInventory(sim);
    if (inv) deps.onScripChanged?.({ ...inv.currencies });
    if (ok) deps.onPersist?.();
    return ok;
  };

  const refreshStash = (): void => {
    hud.updateStash?.(
      Object.assign({}, buildStashPanelViewModel(sim), {
        onboardingStage: getOnboardingStage(sim),
        training: training(),
      }),
    );
  };

  const runStashCommand = (command: Command): void => {
    const ok = runHubCommand(command);
    refreshStash();
    deps.onPlayAudio?.(ok ? 'equip' : 'deny');
  };

  const openStash = (): boolean => {
    if (!isHubActive() || training() < 3) return false;
    pendingFallback = null;
    refreshStash();
    hud.toggleStash?.(true);
    return true;
  };

  const openBounties = (): boolean => {
    if (!isHubActive() || training() < 4) return false;
    pendingFallback = null;
    refreshBounties();
    hud.setBountyNotice?.(null);
    hud.toggleBounties?.(true);
    return true;
  };

  const openTelemetryWall = (): boolean => {
    if (!isHubActive() || training() < 9) return false;
    pendingFallback = null;
    if (hud.updateTelemetryWall) {
      const snap = buildTelemetryWallSnapshot(sim, seenBeatIds);
      hud.updateTelemetryWall(snap.wall, snap.debriefs, snap.outpost2, snap.hubDepth);
    }
    hud.toggleTelemetryWall?.(true);
    return true;
  };

  const greetWithKnot = (station: StationKind, inkKnot?: string): void => {
    const hubDepth = observeRun(sim)?.depth ?? 0;
    const resolvedKnot =
      inkKnot ?? (isHubActive() ? (resolveGreetingKnot(station, hubDepth) ?? undefined) : undefined);
    if (deps.greetOperator) {
      deps.greetOperator(station, resolvedKnot);
      return;
    }
    if (!deps.narrator) return;
    for (const l of deps.narrator.greet(sim, station, resolvedKnot) ?? []) deps.onBark?.(l.speaker, l.line);
  };

  const hasConversation = (): boolean =>
    deps.hasActiveConversation ? deps.hasActiveConversation() : Boolean(deps.narrator?.conversation?.());

  const openActivity = (
    activity: ExtendedStationActivityInput,
    openedByShortcut = false,
    sourceStation?: StationKind,
  ): void => {
    const hubDepth = observeRun(sim)?.depth ?? 0;
    if (
      activity === 'shield_calibration' ||
      (hubDepth === 1 && sourceStation === 'gaffer' && activity === 'bench_calibration')
    ) {
      openStationPanel('gaffer', openedByShortcut);
      return;
    }
    if (
      activity === 'foundry_forge' ||
      (hubDepth === 1 && sourceStation === 'proptable' && activity === 'stash_locker')
    ) {
      openStationPanel('proptable', openedByShortcut);
      return;
    }
    if (activity === 'bench_calibration') {
      openCalibrationBench();
      return;
    }
    if (activity === 'board_bounties') {
      openBounties();
      return;
    }
    if (activity === 'stash_locker') {
      openStash();
      return;
    }
    openStationPanel(EXTENDED_ACTIVITY_TO_STATION[activity] ?? 'merchant', openedByShortcut);
  };

  const openFallback = (next: PendingOperatorFallback): void => {
    if (next.ownPanel) openStationPanel(next.station, next.fromShortcut);
    else openActivity(next.activity, next.fromShortcut, next.station);
  };

  /** Opens this now, or after the talk that has just started: under it, a panel would be lost. */
  const openAfterTalk = (next: PendingOperatorFallback): void => {
    pendingFallback = isHubActive() && hasConversation() ? next : null;
    if (pendingFallback) deps.onPlayAudio?.('open');
    else openFallback(next);
  };

  const openHubStation = (station: StationKind, openedByShortcut: boolean): void => {
    // A postponed question can route another contact straight to their service. The visit still counts.
    if (isHubActive()) noteStationVisit(sim, station);
    const hubDepth = observeRun(sim)?.depth ?? 0;
    // The first departure is a route choice. Leave postponed conversations with their speaker.
    if (station === 'gate' && hubDepth === 0 && isHubActive() && !observeRun(sim)?.sectorsCleared) {
      pendingFallback = null;
      openStationPanel(station, openedByShortcut);
      return;
    }
    if (isHubActive() && deps.resumeTalk && hasConversation()) {
      // A closed talk still waits for its answer: here it comes back, elsewhere it must not cost a talk.
      const next = afterTalk(station, openedByShortcut, hubDepth);
      if (deps.resumeTalk(station)) pendingFallback = next;
      else openFallback(next);
      return;
    }
    const ending = deps.storyEnding?.() ?? '';
    const talk = isHubActive() ? nextStationTalk(sim, hubDepth, station, seenBeatIds, ending) : null;
    if (talk) {
      seenBeatIds.add(talk.id);
      applyBeatSimSideEffects(talk.id);
      greetWithKnot(station, talk.inkKnot);
      openAfterTalk(afterTalk(station, openedByShortcut, hubDepth));
      return;
    }
    const isRouted =
      isHubActive() &&
      (hubDepth === 1 ? isAct2Operator(station) || station === 'vending' : isHubOperator(station));
    if (isRouted || (isHubActive() && isStoryOver(ending))) {
      syncClearedZonesFromRun();
      // Stations that talk only because the story is over keep the panel they always had.
      const ownPanel = !isRouted;
      const openNext = (activity: ExtendedStationActivityInput): void =>
        openFallback({ station, activity, fromShortcut: openedByShortcut, ownPanel });
      const resolution = resolveOperatorInteraction(station, {
        seenBeatIds,
        clearedZones,
        deaths: observeRun(sim)?.deaths ?? 0,
        hubDepth,
        ending,
      });
      if (resolution.mode === 'dialogue') {
        const beatId = resolution.beat?.id ?? resolution.beatId;
        if (beatId) {
          seenBeatIds.add(beatId);
          applyBeatSimSideEffects(beatId);
        }
        const fallbackStation = EXTENDED_ACTIVITY_TO_STATION[resolution.fallbackActivity] ?? station;
        greetWithKnot(station, resolution.beat?.inkKnot ?? resolution.knot ?? undefined);
        const suppressAutoOpen =
          getOnboardingStage(sim) === 1 &&
          (training() === 0 || Boolean(sim.shiftIntro && !sim.shiftIntro.complete)) &&
          (beatId === 'supervisor_sector01_briefing' || beatId === 'merchant_arrival');
        if (suppressAutoOpen) {
          pendingFallback = null;
          if (hasConversation()) deps.onPlayAudio?.('open');
          return;
        }
        if (hasConversation()) {
          pendingFallback = {
            station:
              station === 'proptable' || station === 'gaffer' || station === 'vending'
                ? station
                : fallbackStation,
            activity: resolution.fallbackActivity,
            fromShortcut: openedByShortcut,
            ...(ownPanel && { station, ownPanel }),
          };
          deps.onPlayAudio?.('open');
        } else {
          pendingFallback = null;
          openNext(resolution.fallbackActivity);
        }
        return;
      }
      if (hubDepth === 1 && station === 'vending' && !seenBeatIds.has('hub2_vending_arrival')) {
        seenBeatIds.add('hub2_vending_arrival');
        greetWithKnot('vending');
        if (hasConversation()) {
          pendingFallback = { station: 'vending', activity: 'stash_locker', fromShortcut: openedByShortcut };
          deps.onPlayAudio?.('open');
          return;
        }
      }
      pendingFallback = null;
      finishDebrief(sim, seenBeatIds, station, deps.onPersist); // no talk left, so nothing to announce
      if (isStoryOver(ending)) {
        openNext(resolution.activity);
        return;
      }
      greetWithKnot(station); // the greeting can start a chapter, and the last gate needs some of them
      openAfterTalk({ station, activity: resolution.activity, fromShortcut: openedByShortcut, ownPanel });
      return;
    }

    greetWithKnot(station);
    openAfterTalk(ownPanelOf(station, openedByShortcut)); // the greeting can start a chapter
  };

  const handleShortcutTarget = (target: HubRouterShortcutTarget): void => {
    switch (target) {
      case 'merchant':
      case 'gaffer':
      case 'supervisor':
        openHubStation(target, true);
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

  const syncConversationHandoff = (talk: unknown): void => {
    if (!talkWatch.released(talk) || pendingFallback === null) return;
    const next = pendingFallback;
    pendingFallback = null;
    if (!isHubActive()) return;
    if (!talk) finishDebrief(sim, seenBeatIds, next.station, deps.onPersist);
    openFallback(next);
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

    const inv = observeInventory(sim);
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

  const stashCallbacks: StashPanelCallbacks = {
    onSelectTab: (tab) => {
      runHubCommand({ type: 'stash_tab', tab });
      deps.onPlayAudio?.('tab');
    },
    onDeposit: (itemId) => runStashCommand({ type: 'stash_deposit', itemId }),
    onRecover: (itemId) => runStashCommand({ type: 'recovery_take', itemId }),
    onWithdraw: (tab, slot) => runStashCommand({ type: 'stash_withdraw', tab, slot }),
    onSaveLoadout: (slot) => runStashCommand({ type: 'loadout_save', slot }),
    onApplyLoadout: (slot) => runStashCommand({ type: 'loadout_apply', slot }),
    onQuickPrep: () => runStashCommand({ type: 'quick_prep' }),
    onBulkScrap: (quote) => runStashCommand({ type: 'bulk_scrap', quote }),
  };

  const bountyCallbacks: HubBountyPanelCallbacks = {
    onClaim: (bountyId) => {
      const ok = runHubCommand({ type: 'bounty_claim', bountyId });
      refreshBounties();
      hud.setBountyNotice?.(sim.bountyStatusMessage ?? null);
      deps.onPlayAudio?.(ok ? 'equip' : 'deny');
    },
  };

  if (deps.registerHudCallbacks !== false) {
    hud.setOutpostPanelCallbacks({
      calibration: calibrationCallbacks,
      stash: stashCallbacks,
      bounty: bountyCallbacks,
    });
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
    postponeTalk: talkWatch.postpone,
    clearPendingFallback: () => {
      pendingFallback = null;
    },
    getPendingFallback: () => pendingFallback,
    applyChassisRespec,
  };
}
