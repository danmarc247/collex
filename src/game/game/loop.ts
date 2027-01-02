/** The real-time loop: reads the devices, runs the simulation in fixed steps and draws. Not used in test mode. */
import type { AudioEngine } from '../../engine/audio/api';
import type { InputState } from '../../engine/input';
import type { MenuAction } from '../../engine/menuPad';
import type { StatsOverlay } from '../../engine/statsOverlay';
import { type Actions, type Command, noActions } from '../../sim/world/actions';
import { type Sim, STEP } from '../../sim/world/sim';
import type { Flow } from '../flow';
import type { Hud } from '../hud';
import { placeLabel } from '../placeLabel';
import type { Autoplay } from './autoplay';
import type { LevelViews } from './levelViews';
import type { PlayerInput } from './playerInput';
import type { Present } from './present';
import { createLiveReplayRecorder, type LiveReplayRecorder } from './replayRecorder';
import type { Saving } from './saving';
import type { ScreenFeedback } from './screenFeedback';
import type { SimSteps } from './simSteps';
import type { SlowGame } from './slowGame';
import { GAME } from './tuning.data';
import type { Viewport } from './viewport';
import type { WorldTerminal } from './worldTerminal';

export interface GameLoop {
  /** Frames per second, smoothed. */
  readonly fps: number;
  start(): void;
  stop(): void;
  exportReplayJson(): string | null;
}

export function createLoop(deps: {
  sim: Sim;
  collapsing?(): boolean;
  collapsePrompt?(): boolean;
  /** Play halts: no devices are read and no steps run. Commands wait for the next step. */
  halted?(): boolean;
  menuInput?(now: number): void;
  flow: Flow;
  input: InputState;
  hud: Pick<
    Hud,
    | 'capturesInput'
    | 'panelOpen'
    | 'toggleInventory'
    | 'toggleSkillLoadout'
    | 'toggleTacticalMap'
    | 'toggleWorldAtlas'
    | 'toggleGuide'
  >;
  /** How fast the game runs, and whether it waits while a panel is open. */
  pace?(): { gameSpeed: number; pausePanels: boolean };
  audio: AudioEngine | null;
  /** Commands that wait for the next step. */
  queue: readonly Command[];
  viewport: Viewport;
  slowGame?: SlowGame;
  statsOverlay: Pick<StatsOverlay, 'setNote'>;
  autoplay: Autoplay;
  terminal: Pick<WorldTerminal, 'captured' | 'hover' | 'click'> & {
    menuAction?(action: MenuAction): void;
  };
  playerInput: PlayerInput;
  feedback: Pick<ScreenFeedback, 'holds'>;
  levels: LevelViews;
  steps: Pick<SimSteps, 'run'>;
  saving: Pick<Saving, 'played'>;
  present: Present;
  /** Optional live input recorder for deterministic bug-repro capture. */
  replay?: LiveReplayRecorder;
  /** Convenience flag to auto-start an internal live replay recorder for this loop. */
  recordReplay?: boolean;
  disposed(): boolean;
  fatalSignal?: AbortSignal;
  onFatal(reason: unknown): void;
}): GameLoop {
  const { sim, flow, input, hud, audio, viewport, autoplay, terminal, playerInput, levels, steps } = deps;
  const replay = deps.replay ?? (deps.recordReplay ? createLiveReplayRecorder() : null);
  if (!deps.replay && replay) replay.start(sim);
  let replayStep = 0;
  let accumulator = 0;
  let fps = 0;
  let lastTime = performance.now();
  let rafId = 0;

  const stepSim = (actions: Actions): void => {
    if (replay?.active) {
      if (deps.queue.length > 0) {
        replay.capture(replayStep++, {
          ...actions,
          commands: [...(actions.commands ?? []), ...deps.queue],
        });
      } else {
        replay.capture(replayStep++, actions);
      }
    }
    steps.run(actions);
  };

  /** Panel inputs the HUD's own key handler does not see, such as a mouse side button. */
  const readPanels = (): void => {
    if (input.pressed('inventory')) hud.toggleInventory();
    if (input.pressed('skills')) hud.toggleSkillLoadout();
    if (input.pressed('map')) hud.toggleTacticalMap();
    if (input.pressed('atlas')) hud.toggleWorldAtlas();
    if (input.pressed('guide')) hud.toggleGuide?.();
  };

  const readDevices = (dt: number): void => {
    if (deps.collapsing?.()) {
      playerInput.release();
      return;
    }
    if (autoplay.enabled) {
      readPanels();
    } else if (terminal.captured) {
      const { x, y, inside } = input.pointer;
      playerInput.halt();
      if (inside) terminal.hover(x, y);
      if (input.leftPressed) terminal.click(x, y);
    } else {
      if (hud.capturesInput()) playerInput.pause();
      else playerInput.read(dt);
      readPanels();
    }
  };

  const runStep = (): void => {
    if (deps.collapsing?.()) {
      stepSim(noActions());
      return;
    }
    if (!autoplay.enabled) {
      playerInput.takeLatched();
      stepSim(playerInput.actions);
      return;
    }
    const bot = autoplay.nextActions();
    playerInput.aim.x = bot.aimX;
    playerInput.aim.z = bot.aimZ;
    stepSim(bot);
    autoplay.report();
  };

  /** As many fixed steps as fit into the time that has passed; what a slow machine cannot do is dropped. */
  const advance = (dt: number): void => {
    if (!deps.feedback.holds(dt)) accumulator += dt;
    let stepsRun = 0;
    for (; accumulator >= STEP && stepsRun < GAME.maxStepsPerFrame; stepsRun++) {
      runStep();
      accumulator -= STEP;
    }
    if (stepsRun >= GAME.maxStepsPerFrame && accumulator >= STEP) {
      accumulator %= STEP;
    }
  };

  const adaptResolution = (frameMs: number): void => {
    // Title rendering and boot stalls cannot predict the cost of the playable scene.
    if (document.visibilityState !== 'visible' || levels.rebuilding || flow.state === 'title')
      viewport.pause();
    else if (viewport.adapt(frameMs)) deps.statsOverlay.setNote(`res ${Math.round(viewport.scale * 100)}%`);
  };

  const watchSpeed = (frameMs: number): void => {
    const played =
      document.visibilityState === 'visible' &&
      flow.state === 'playing' &&
      !levels.rebuilding &&
      !hud.capturesInput() &&
      !deps.collapsing?.();
    deps.slowGame?.frame(frameMs, played);
  };

  const frame = (now: number): void => {
    rafId = 0;
    if (deps.disposed() || deps.fatalSignal?.aborted) return;
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(0.1, elapsed);
    // The title screen needs no level; the first one is built when the player leaves the title.
    if (!levels.built && !levels.rebuilding && flow.state !== 'title') {
      const { theme, depth, zoneId } = sim.level;
      void levels.travel(placeLabel(theme, depth, zoneId));
    }
    adaptResolution(now - lastTime);
    watchSpeed(now - lastTime);
    lastTime = now;
    fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
    if (input.gesture && audio && !audio.unlocked && flow.state !== 'title')
      void audio.unlock().catch(() => {});

    const collapsing = Boolean(deps.collapsing?.());
    const collapsePrompt = Boolean(deps.collapsePrompt?.());
    if (collapsePrompt || (!collapsing && hud.capturesInput())) {
      deps.menuInput?.(now);
    } else if (!collapsing && terminal.captured) {
      const action = input.pollMenu(now);
      if (action) terminal.menuAction?.(action);
    }
    if (autoplay.enabled && !levels.rebuilding && !deps.collapsing?.() && !deps.halted?.())
      autoplay.frame?.(dt);
    const playing = flow.state === 'playing' && !levels.rebuilding;
    const halted = playing && Boolean(deps.halted?.());
    const pace = deps.pace?.();
    const speed = playing && !halted && !deps.collapsing?.() ? (pace?.gameSpeed ?? 1) : 1;
    if (halted) deps.saving.played(elapsed);
    else if (playing) {
      readDevices(dt);
      const waits = pace?.pausePanels && !deps.collapsing?.() && hud.panelOpen();
      if (!waits) advance(dt * speed);
      // What the player does in the panel still counts, one step for each frame with a command.
      else if (deps.queue.length > 0) stepSim(noActions());
      // Real time, not the capped step: a slow machine saves as often as a fast one.
      deps.saving.played(elapsed);
    } else if (flow.state === 'dead' && deps.queue.length > 0) {
      stepSim(noActions());
    }
    input.endFrame();
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      deps.present(playing ? Math.min(1, accumulator / STEP) : 1, dt * speed);
    }
    if (!deps.disposed() && !deps.fatalSignal?.aborted) rafId = requestAnimationFrame(guarded);
  };

  /** A frame that fails ends the game with a reason instead of a frozen picture. */
  function guarded(now: number): void {
    try {
      frame(now);
    } catch (reason) {
      deps.onFatal(reason);
    }
  }

  return {
    get fps() {
      return fps;
    },
    start() {
      if (rafId !== 0 || deps.disposed() || deps.fatalSignal?.aborted) return;
      rafId = requestAnimationFrame(guarded);
    },
    stop() {
      if (rafId !== 0) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    exportReplayJson() {
      return replay?.exportJson() ?? null;
    },
  };
}
