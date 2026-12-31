/** Stations, vendors and services of an outpost: what opens them, what they say, and when their panel closes. */

import type { StoryMood } from '../../engine/audio/api';
import { actionOfKey } from '../../engine/input';
import { listSectorModules } from '../../sim/content/registry';
import type { StationKind } from '../../sim/level';
import { observeRun, observeWorld } from '../../sim/observations';
import {
  completePrologueHubBriefing,
  finishedReplays,
  isCampaignCleared,
  knownFromBefore,
  nextLesson,
  stationAvailable,
  trainingLevel,
} from '../../sim/systems';
import type { Command, SceneId } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { createHubShortcutRegistry } from '../contracts/hubShortcuts';
import type { HubService } from '../contracts/hudState';
import { onInspectionPad } from '../contracts/inspectionPad';
import { nearTelemetryWall } from '../contracts/telemetryWall';
import type { Hud } from '../hud';
import { createHubInteractionRouter } from './hubInteractionRouter';
import { HUB_SHORTCUTS } from './hubShortcuts.data';
import type { GameModules } from './modules';
import type { HudStore } from './types';

type RunState = { readonly scene: SceneId; readonly nearStation: string };

export interface HubAccess {
  /** Talks and services already seen by this character; goes into the save. */
  readonly seenBeatIds: ReadonlySet<string>;
  /** Interact next to a vendor opens its panel. False: anything else is left to the simulation. */
  openNearStation(): boolean;
  openService(service: HubService): void;
  /** The HUD opens or closes a station panel itself. */
  setPanel(station: StationKind | null): void;
  /** True when the hero has left the station whose panel is open; the panel must close then. */
  leftOpenPanel(run: RunState | undefined): boolean;
  /** Once per frame: opens the service that was waiting for a talk to end. */
  talkShown(conversation: unknown): void;
  /** The player closed a talk before the last answer: its service opens now, the talk comes back later. */
  talkPostponed(): void;
  /** Closes everything that belonged to the place before. */
  levelChanged(scene: SceneId): void;
  dispose(): void;
}

export function createHubAccess(deps: {
  sim: Sim;
  hud: Hud;
  store: HudStore;
  modules: Pick<GameModules, 'audio' | 'narrator'>;
  /** What the loaded save already knows. */
  known: { readonly seenBeatIds?: Iterable<string>; readonly clearedZones?: Iterable<string> };
  command(cmd: Command): void;
  bark(speaker: string, line: string): void;
  onBarkMood?(mood: StoryMood): void;
  /** Shortcuts wait while a menu owns the keyboard or the game does not run. */
  testMode?: boolean;
  inputCaptured(): boolean;
  persist(): void;
}): HubAccess {
  const { sim, hud, store, modules, command } = deps;
  const { audio } = modules;
  const isHubActive = () => sim.level.theme === 'hub';
  /** A panel opened by a shortcut stays open away from its station. */
  let openedByShortcut: StationKind | null = null;
  const seenBeatIds = new Set<string>(deps.known.seenBeatIds ?? []);
  const start = observeRun(sim);
  if (start)
    for (const id of knownFromBefore(seenBeatIds, start.sectorsCleared, start.level)) seenBeatIds.add(id);
  const clearedZones = new Set<string>(deps.known.clearedZones ?? []);
  for (const mod of listSectorModules()) {
    for (const zone of mod.getHudSummary(sim).clearedZones) clearedZones.add(zone);
  }

  const training = () => (deps.testMode || isCampaignCleared(sim) ? 30 : trainingLevel(seenBeatIds));
  const available = (kind: string) => stationAvailable(kind, observeRun(sim)?.depth ?? 0, training());
  // The departure board also confirms arrival when the player goes straight to the gate.
  const confirmArrival = () => {
    if (sim.prologue?.prologueCompleted && !sim.prologue.firstHubBriefingComplete) {
      completePrologueHubBriefing(sim);
    }
  };
  const router = createHubInteractionRouter({
    training,
    sim,
    hud,
    openStationPanel(station, byShortcut) {
      if (station === 'gate') confirmArrival();
      openedByShortcut = byShortcut ? station : null;
      store.setState({ openStation: station });
      audio?.ui('open');
    },
    isHubActive,
    seenBeatIds,
    clearedZones,
    greetOperator(station, inkKnot) {
      confirmArrival();
      const lines = modules.narrator?.greet?.(sim, station, inkKnot);
      const conv = modules.narrator?.conversation?.();
      const shown = conv ? new Set(conv.lines.map((l) => l.line)) : null;
      const played = new Set<string>();
      for (const l of lines ?? []) {
        if (shown?.has(l.line)) continue;
        deps.bark(l.speaker, l.line);
        if (l.sfx && !played.has(l.sfx)) {
          played.add(l.sfx);
          audio?.storySfx?.(l.sfx);
        }
        if (l.mood === 'hush' || l.mood === 'hold' || l.mood === 'void') {
          deps.onBarkMood?.(l.mood);
        }
      }
    },
    hasActiveConversation: () => Boolean(modules.narrator?.conversation?.()),
    resumeTalk: (station) => modules.narrator?.resume?.(station) ?? false,
    storyEnding: () => modules.narrator?.ending?.() ?? '',
    onPlayAudio: (sound) => audio?.ui(sound),
    onCycleProvingMode() {
      command({ type: 'proving_mode', mode: 'cycle' });
      audio?.ui('tab');
    },
    onScripChanged: (currencies) => store.setState({ currencies }),
    onPersist: () => deps.persist(),
  });

  function openService(service: HubService): void {
    if (!isHubActive() || !isCampaignCleared(sim)) return;
    openedByShortcut = null;
    store.setState({ openStation: null });
    switch (service) {
      case 'calibration':
        router.openCalibrationBench();
        return;
      case 'stash':
        router.openStash();
        return;
      case 'bounties':
        router.openBounties();
        return;
      case 'telemetry':
        router.openTelemetryWall();
        return;
      default:
        openedByShortcut = service;
        store.setState({ openStation: service });
        audio?.ui('open');
    }
  }

  const listening = new AbortController();
  const shortcuts = createHubShortcutRegistry({
    isHubActive,
    isInputCaptured: () => deps.inputCaptured(),
    onTrigger: (target) => {
      if (!available(target) || (target === 'proving_bay' && training() < 5)) return;
      if (
        isCampaignCleared(sim) &&
        (target === 'gaffer' ||
          target === 'supervisor' ||
          target === 'merchant' ||
          target === 'stash' ||
          target === 'telemetry')
      ) {
        openService(target === 'gaffer' ? 'calibration' : target === 'supervisor' ? 'bounties' : target);
        return;
      }
      router.handleShortcutTarget(target);
    },
  });
  for (const binding of HUB_SHORTCUTS) shortcuts.register(binding);
  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.repeat) return;
    // A key the player has bound to an action belongs to that action alone.
    if (actionOfKey(store.getState().settings.bindings, e.code)) return;
    if (
      e.code === 'KeyT' &&
      !isHubActive() &&
      sim.level.theme !== 'reference' &&
      !e.altKey &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !deps.inputCaptured() &&
      !(
        typeof HTMLElement !== 'undefined' &&
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest('input,textarea,select'))
      ) &&
      sim.prologue?.prologueCompleted !== false &&
      observeRun(sim)?.flow === 'playing'
    ) {
      e.preventDefault();
      command({ type: 'travel', to: 'hub' });
      return;
    }
    shortcuts.handleKeyDown(e);
  };
  window.addEventListener('keydown', onKey, { signal: listening.signal });

  return {
    seenBeatIds,
    openService,
    openNearStation() {
      const run = observeRun(sim);
      const near = run?.nearStation ?? '';
      const at = observeWorld(sim).players[0]?.position;
      if (run && at && onInspectionPad(run, at)) {
        hud.toggleInventory(true);
        return true;
      }
      if (near === '' && run) return at && nearTelemetryWall(run, at) ? router.openTelemetryWall() : false;
      if (near === '' || near === 'exit') return false;
      if (!available(near)) return true;
      router.openHubStation(near, false);
      return true;
    },
    setPanel(station) {
      if (station === null) openedByShortcut = null;
      store.setState({ openStation: station });
    },
    leftOpenPanel(run) {
      const open = store.getState().openStation;
      if (open === null) openedByShortcut = null;
      if (!run || !open) return false;
      if (run.scene === 'hub' && (openedByShortcut === open || run.nearStation === open)) return false;
      openedByShortcut = null;
      return true;
    },
    talkShown(conversation) {
      router.syncConversationHandoff(conversation);
      if (deps.testMode || !isHubActive() || conversation || deps.inputCaptured()) return;
      const run = observeRun(sim);
      if (!run || run.sectorsCleared < 1) return;
      const lesson = nextLesson(
        seenBeatIds,
        run.sectorsCleared + finishedReplays(sim),
        run.level,
        !!store.getState().replayBoard,
      );
      if (!lesson) return;
      const lines = modules.narrator?.greet?.(sim, lesson.station, lesson.knot);
      if (modules.narrator && (!lines?.length || !modules.narrator.conversation?.())) return;
      seenBeatIds.add(lesson.knot);
      seenBeatIds.add(lesson.stamp);
      deps.persist();
    },
    talkPostponed: () => router.postponeTalk(),
    levelChanged() {
      openedByShortcut = null;
      router.clearPendingFallback();
      store.setState({ openStation: null });
      hud.toggleCalibrationBench(false);
      hud.toggleStash(false);
      hud.toggleBounties(false);
      hud.toggleTelemetryWall(false);
    },
    dispose() {
      listening.abort();
      shortcuts.dispose();
    },
  };
}
