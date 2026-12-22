/** Stations, vendors and services of an outpost: what opens them, what they say, and when their panel closes. */

import type { Command, SceneId } from '../../sim/actions';
import { listSectorModules } from '../../sim/content/registry';
import type { StationKind } from '../../sim/level';
import { shiftGreeting } from '../../sim/npc/shiftIntro';
import type { Sim } from '../../sim/sim';
import { completePrologueHubBriefing } from '../../sim/systems/flow';
import { PROVING_MODES, type ProvingMode } from '../../sim/systems/provingBay';
import { Run } from '../../sim/traits';
import type { Hud } from '../hud';
import { createHubInteractionRouter } from '../hud/hubInteractionRouter';
import { createHubShortcutRegistry } from '../hud/hubShortcuts';
import type { GameModules } from '../modules';
import { HUB_SHORTCUTS } from './hubShortcuts.data';
import type { HudStore } from './types';

type RunState = { readonly scene: SceneId; readonly nearStation: string };

export interface HubAccess {
  /** Talks and services already seen by this character; goes into the save. */
  readonly seenBeatIds: ReadonlySet<string>;
  /** Interact next to a vendor opens its panel. False: anything else is left to the simulation. */
  openNearStation(): boolean;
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
  /** Shortcuts wait while a menu owns the keyboard or the game does not run. */
  inputCaptured(): boolean;
  persist(): void;
}): HubAccess {
  const { sim, hud, store, modules, command } = deps;
  const { audio } = modules;
  const isHubActive = () => sim.level.theme === 'hub';
  /** A panel opened by a shortcut stays open away from its station. */
  let openedByShortcut: StationKind | null = null;
  let provingMode: ProvingMode = sim.provingBay?.mode ?? 'single_standin';
  const seenBeatIds = new Set<string>(deps.known.seenBeatIds ?? []);
  const clearedZones = new Set<string>(deps.known.clearedZones ?? []);
  for (const mod of listSectorModules()) {
    for (const zone of mod.getHudSummary(sim).clearedZones) clearedZones.add(zone);
  }

  const router = createHubInteractionRouter({
    sim,
    hud,
    openStationPanel(station, byShortcut) {
      openedByShortcut = byShortcut ? station : null;
      store.setState({ openStation: station });
      audio?.ui('open');
    },
    isHubActive,
    seenBeatIds,
    clearedZones,
    greetOperator(station, inkKnot) {
      if (sim.shiftIntro) sim.shiftIntro = shiftGreeting(sim.shiftIntro, station);
      if (sim.prologue?.prologueCompleted && !sim.prologue.firstHubBriefingComplete) {
        completePrologueHubBriefing(sim);
      }
      const greetFn = modules.narrator?.greet as
        | ((s: Sim, st: StationKind, knot?: string) => readonly { speaker: string; line: string }[])
        | undefined;
      const lines = inkKnot !== undefined ? greetFn?.(sim, station, inkKnot) : greetFn?.(sim, station);
      for (const l of lines ?? []) deps.bark(l.speaker, l.line);
    },
    hasActiveConversation: () => Boolean(modules.narrator?.conversation?.()),
    resumeTalk: (station) => modules.narrator?.resume?.(station) ?? false,
    storyEnding: () => modules.narrator?.ending?.() ?? '',
    onPlayAudio: (sound) => audio?.ui(sound),
    onCycleProvingMode() {
      const next = (PROVING_MODES.indexOf(provingMode) + 1) % PROVING_MODES.length;
      provingMode = PROVING_MODES[next] ?? 'single_standin';
      command({ type: 'proving_mode', mode: provingMode });
      audio?.ui('tab');
    },
    onScripChanged: (currencies) => store.setState({ currencies }),
    onPersist: () => deps.persist(),
  });

  const listening = new AbortController();
  const shortcuts = createHubShortcutRegistry({
    isHubActive,
    isInputCaptured: () => deps.inputCaptured(),
    onTrigger: (target) => router.handleShortcutTarget(target),
  });
  for (const binding of HUB_SHORTCUTS) shortcuts.register(binding);
  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.repeat) return;
    shortcuts.handleKeyDown(e);
  };
  window.addEventListener('keydown', onKey, { signal: listening.signal });

  return {
    seenBeatIds,
    openNearStation() {
      const near = sim.world.get(Run)?.nearStation ?? '';
      if (near === '' || near === 'exit') return false;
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
    talkShown: (conversation) => router.syncConversationHandoff(conversation),
    talkPostponed: () => router.postponeTalk(),
    levelChanged(scene) {
      openedByShortcut = null;
      router.clearPendingFallback();
      store.setState({ openStation: null });
      hud.toggleCalibrationBench(false);
      hud.toggleStash(false);
      hud.toggleBounties(false);
      hud.toggleTelemetryWall(false);
      if (scene === 'hub') provingMode = sim.provingBay?.mode ?? 'single_standin';
    },
    dispose() {
      listening.abort();
      shortcuts.dispose();
    },
  };
}
