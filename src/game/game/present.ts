/** One rendered frame, in this order: camera, level, tension, screen, sound, story, HUD, title, particles, draw. */
import type * as THREE from 'three/webgpu';
import { EFFECT_SHIFT_THRESHOLD, type Pipeline } from '../../engine/look';
import type { StatsOverlay } from '../../engine/statsOverlay';
import { observeWorld, withObservationFrame } from '../../sim/observations';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import { labelsFor } from '../contracts/strings';
import type { Flow } from '../flow';
import type { Hud } from '../hud';
import { createArrivalHud } from '../overlays/arrival';
import { hitSplit } from '../view/actors/hitTone';
import type { GroundCursor } from '../view/cursor';
import type { QuarksFx } from '../view/fx/quarks';
import type { BossEntrances } from './bossEntrance';
import type { HeroPosition } from './heroPosition';
import { createLevelGrade } from './levelGrade';
import type { LevelViews } from './levelViews';
import { pictureFocus } from './pictureFocus';
import type { PlayerInput } from './playerInput';
import { createScreenBreak } from './screenBreak';
import type { ScreenFeedback } from './screenFeedback';
import type { SimSteps } from './simSteps';
import type { Point } from './targets';
import type { LiveSettings } from './types';

/** The burst of a hit: small and cyan, larger and red for a critical one. */
export function hitBurst(
  particles: Pick<QuarksFx, 'burst'> | null,
  at: { x: number; z: number; crit: boolean },
): void {
  particles?.burst(at.x, 1.0, at.z, at.crit ? 0xff2442 : 0x18e0d0, at.crit ? 22 : 10);
}

import type { WorldTerminal } from './worldTerminal';
import type { ZoneTension } from './zoneTension';

/** `alpha` is the way between the last two steps, `dt` the seconds since the last rendered frame. */
export type Present = (alpha: number, dt: number) => void;

export function createPresent(deps: {
  loot?: { begin(events: readonly SimEvent[]): readonly SimEvent[] };
  sim: Sim;
  renderer: THREE.WebGPURenderer;
  pipeline: Pipeline;
  rig: CameraRig;
  flow: Flow;
  settings: LiveSettings;
  testMode: boolean;
  /** Id of the review being shown, if any. */
  review?: string;
  steps: Pick<SimSteps, 'takeEvents'>;
  hero: HeroPosition;
  feedback: ScreenFeedback;
  hud: Pick<Hud, 'capturesInput' | 'worldMapOpen'>;
  hudRoot: HTMLElement;
  terminal: WorldTerminal;
  entrance: BossEntrances;
  playerInput: Pick<PlayerInput, 'aim' | 'cursor' | 'actions'>;
  levels: LevelViews;
  tension: ZoneTension;
  cursor: GroundCursor;
  particles: QuarksFx | null;
  statsOverlay: Pick<StatsOverlay, 'begin' | 'update'>;
  /** Decay of the interface for this much Friction, 0..1 each. */
  decay(friction: number): number;
  sound(events: readonly SimEvent[], hero: Point, tick: number, dt: number): void;
  story(events: readonly SimEvent[], hero: Point, dt: number): void;
  showHud(events: readonly SimEvent[], hero: Point, decay: number, dt: number): void;
  showTitle(shown: boolean, reducedMotion: boolean): void;
}): Present {
  const { sim, renderer, pipeline, rig, flow, testMode, hero, hud, terminal, entrance, playerInput, levels } =
    deps;
  const { tension, particles } = deps;
  const { flash, wound } = deps.feedback;
  const grade = pipeline.steps.includes('grade') ? createLevelGrade(pipeline.controls, testMode) : null;
  const breakScreen = createScreenBreak(pipeline.controls, deps.review === 'heavy-hits');
  const showArrivalHud = createArrivalHud(deps.hudRoot);

  const updateLevel = (events: readonly SimEvent[], at: Point, tick: number, alpha: number, dt: number) => {
    const { frame } = levels;
    frame.tick = tick;
    frame.alpha = alpha;
    frame.time = Math.max(0, (tick - 1 + alpha) / 60);
    frame.dt = entrance.running ? 0 : dt;
    frame.focus = entrance.focus(at);
    frame.posing = entrance.posing;
    frame.azimuth = rig.azimuth;
    frame.closeUp = terminal.captured;
    if (levels.rebuilding) return;
    levels.update(events);
    terminal.update(frame.time);
  };

  /** Flash, colour shift and focus of the finished picture. */
  const updateScreen = (at: Point, friction: number, dt: number): void => {
    const settings = deps.settings.current;
    flash.update(dt, settings.reduceFlashing);
    wound.update(dt, settings.reduceFlashing);
    const c = pipeline.controls;
    const tensionShift = settings.reducedMotion ? 0 : tension.state.visualHints.vignetteIntensity * 0.4;
    const rawShift = hitSplit(flash.pulse) + friction * 0.25 + tensionShift;
    const still = entrance.running;
    c.shift = !still && rawShift * 0.012 > EFFECT_SHIFT_THRESHOLD ? Math.min(1, rawShift) : 0;
    c.flash = still ? 0 : flash.level;
    c.flashColor.setHex(flash.color);
    c.wound = still ? undefined : wound.frame;
    c.player = entrance.running || terminal.captured ? undefined : at;
    c.focus = pictureFocus(rig.camera.position, at, entrance.view ?? terminal.framing);
  };

  const updateCursor = (playing: boolean, time: number, opacity: number): void => {
    const shown = opacity > 0 && playing && !hud.capturesInput() && !testMode;
    const { mode, x, z, talk } = playerInput.cursor;
    renderer.domElement.classList.toggle('talk-cursor', shown && !terminal.captured && talk);
    deps.cursor.update(
      shown ? mode : 'hidden',
      x,
      z,
      time,
      shown ? playerInput.actions.moveTo : null,
      opacity,
    );
  };

  const updateParticles = (events: readonly SimEvent[], dt: number): void => {
    if (!particles) return;
    for (const ev of events) {
      if (ev.type === 'hit') hitBurst(particles, ev);
    }
    particles.update(dt);
  };

  return (alpha, dt) =>
    withObservationFrame(sim, () => {
      deps.statsOverlay.begin();
      const tick = observeWorld(sim).tick;
      const at = hero.at(alpha);
      const time = Math.max(0, (tick - 1 + alpha) / 60);
      const events = deps.steps.takeEvents();
      const audible = deps.loot?.begin(events) ?? events;
      deps.feedback.handle(events);

      const playing = flow.state === 'playing';
      const captured = hud.capturesInput() || terminal.captured;
      entrance.frame(at, dt);
      rig.setFocusOverride(entrance.view ?? terminal.framing);
      rig.update(at, playing && !captured ? playerInput.aim : null, dt, time);
      const friction = (observeWorld(sim).run?.friction ?? 0) / 100;
      const decay = deps.decay(friction);
      levels.frame.damagePrefix = events.length ? labelsFor(decay).floatPrefix : '';
      updateLevel(events, at, tick, alpha, dt);
      tension.update(at, dt);
      grade?.(sim.level, tick, flow.state === 'title' || hud.worldMapOpen());
      updateScreen(at, friction, dt);
      breakScreen(events, time, sim.level.tilesetId, deps.settings.current);
      deps.sound(audible, at, tick, dt);
      deps.story(events, at, dt);
      deps.showHud(events, at, decay, dt);
      const bypass =
        !playing || hud.capturesInput() || terminal.captured || deps.settings.current.reducedMotion;
      const opacity = showArrivalHud(bypass ? 1 : levels.built ? rig.arrivalProgress : 0, entrance.hud);
      updateCursor(playing, time, opacity);
      deps.showTitle(flow.state === 'title' && !testMode, deps.settings.current.reducedMotion);
      updateParticles(events, dt);

      // One frame is several passes (shadows, scene, post); count them all.
      renderer.info.reset();
      if (!levels.warming) pipeline.render();
      deps.statsOverlay.update(opacity);
    });
}
