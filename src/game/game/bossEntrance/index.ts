/**
 * The entrance of a boss: play halts, the interface goes, the camera moves in, the boss poses with its own sound
 * under its name, and play goes on where it stopped. The simulation knows nothing about it: the loop only asks
 * `hold()` and runs no steps meanwhile.
 */
import type { AudioEngine } from '../../../engine/audio/api';
import type { InputState } from '../../../engine/input';
import { observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import type { CameraRig } from '../../camera';
import type { PosingBoss } from '../../contracts';
import { drawnBossHeight } from '../../view/actors/bossSpecs';
import { ZONE_PALETTES, type ZonePalette } from '../../view/level/harmony/zonePalettes';
import type { TilesetId } from '../../view/level/tilesets';
import type { Point } from '../targets';
import { type BossEntrance, entranceOf } from './entrances';
import { poseLamps } from './lamps';
import type { BossNameplate } from './nameplate';
import { poseAt } from './pose';
import { wantsToSkip } from './skip';
import { createStartRule, type SeenBoss } from './startRule';
import { ENTRANCE, entranceAt, entranceEnd } from './timeline';
import { type CloseView, chooseView, lineIsOpen, mixView } from './view';

/** The camera keeps closing in a little during the pose, and jolts once when it hits. */
const PUSH = 0.07;
const JOLT = 0.035;
/** Seconds until the boss has left its place in the fight. */
const POSE_IN = 0.45;
const NEAR = 9;
/** Places on the way in that are drawn once beforehand, 1 is the close view. */
const PLACES = [0.45, 0.75, 1] as const;

export interface EntranceSettings {
  readonly reducedMotion: boolean;
  readonly reduceFlashing: boolean;
}

interface Running {
  readonly level: unknown;
  readonly id: number;
  readonly entrance: BossEntrance;
  readonly play: CloseView;
  readonly close: CloseView;
  readonly facing: number;
  readonly height: number;
  readonly palette: ZonePalette | undefined;
  time: number;
  skippedAt: number | null;
  heard: boolean;
}

export type BossEntrances = ReturnType<typeof createBossEntrances>;

export function createBossEntrances(deps: {
  sim: Sim;
  rig: Pick<CameraRig, 'view' | 'arrivalProgress'>;
  input: Pick<InputState, 'pressed' | 'pollGamepad' | 'pad' | 'leftPressed' | 'rightPressed' | 'drain'>;
  audio: Pick<AudioEngine, 'entrance'> | null;
  settings(): EntranceSettings;
  /** The game is being played, by a person, and nothing lies over it. */
  playing(): boolean;
  /** False where no entrance will ever run. */
  wanted?: boolean;
  releaseControls(): void;
  nameplate: BossNameplate;
}) {
  const { sim, rig, input, audio, nameplate } = deps;
  const rule = createStartRule();
  let now: Running | null = null;
  let view: (CloseView & { exact: true }) | null = null;
  let posing: PosingBoss | null = null;
  let hud = 1;
  let zoom = 0;
  let rehearsed: unknown = null;

  /** Behind the arrival in a level, or in its first frames where there is none: what would cost a frame when the name appears. */
  function rehearse(): void {
    const { level } = sim;
    const entrance = entranceOf(undefined, level.tilesetId);
    if (!entrance || nameplate.rehearse(entrance, ZONE_PALETTES[level.tilesetId as TilesetId]))
      rehearsed = level;
  }

  type Row = ReturnType<typeof observeWorld>['enemies'][number];
  /** Where the camera goes for this boss. */
  function approach(boss: Row, entrance: BossEntrance, hero: Point) {
    const { level } = sim;
    const at = { x: boss.position.x ?? 0, z: boss.position.z ?? 0 };
    const height = drawnBossHeight(entrance.body, !!boss.enemy.elite) * boss.size;
    const close = chooseView({
      level,
      boss: { ...at, facing: boss.facing?.angle ?? 0, height },
      play: rig.view,
      bystanders: [
        hero,
        ...observeWorld(sim)
          .enemies.filter((row) => row.id !== boss.id)
          .map((row) => ({ x: row.position.x ?? 0, z: row.position.z ?? 0 }))
          .filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < NEAR),
      ],
      shot: entrance.shot,
    });
    return { close, height, palette: ZONE_PALETTES[level.tilesetId as TilesetId] };
  }

  function start(hero: Point): void {
    const { level } = sim;
    const { enemies } = observeWorld(sim);
    const bosses: SeenBoss[] = [];
    for (const row of enemies) {
      if (!row.boss || row.enemy.kind !== 'understudy') continue;
      const { hp = 0, max = 0 } = row.health ?? {};
      const { x = 0, z = 0 } = row.position;
      const kind = entranceOf(row.live?.archetypeId, level.tilesetId)?.sound ?? String(row.id);
      bosses.push({ id: row.id, kind, x, z, awake: !!row.enemy.awake, hp, maxHp: max });
    }
    if (bosses.length === 0) return;
    const id = rule.next(level, bosses, hero, (a, b) => lineIsOpen(level, a, b));
    const boss = enemies.find((row) => row.id === id);
    const entrance = boss && entranceOf(boss.live?.archetypeId, level.tilesetId);
    if (!boss || !entrance) return;
    const { close, height, palette } = approach(boss, entrance, hero);
    now = {
      level,
      id: boss.id,
      entrance,
      play: rig.view,
      close,
      facing: close.azimuth - entrance.shot.side,
      height,
      palette,
      time: 0,
      skippedAt: null,
      heard: false,
    };
    deps.releaseControls();
    input.drain();
    nameplate.write(entrance, palette);
  }

  function stop(): void {
    if (!now) return;
    now = null;
    view = null;
    posing = null;
    hud = 1;
    zoom = 0;
    nameplate.show(0, 0, true);
    // What is held down now was meant for the entrance, not for the fight.
    deps.releaseControls();
    input.drain();
  }

  function draw(run: Running): void {
    const { reducedMotion, reduceFlashing } = deps.settings();
    const { time, close } = run;
    const frame = entranceAt(time, run.skippedAt);
    hud = frame.hud;
    zoom = reducedMotion ? Number(frame.zoom > 0.5 || time < ENTRANCE.sound) : frame.zoom;
    const held = Math.min(1, Math.max(0, (time - ENTRANCE.sound) / (ENTRANCE.back - ENTRANCE.sound)));
    const since = time - ENTRANCE.impact;
    const jolt = since < 0 ? 0 : Math.exp(-since * 9) * Math.min(1, since * 40);
    const distance = reducedMotion ? 1 : 1 + PUSH * (1 - held) - JOLT * jolt;
    view = {
      ...mixView(run.play, { ...close, distance: close.distance * distance }, zoom),
      exact: true,
    };
    const arrived = Math.min(1, time / POSE_IN);
    posing = {
      id: run.id,
      parts: poseAt(run.entrance.pose, time),
      lamps: poseLamps(close, run.height, run.palette, zoom * (run.entrance.shot.lamps ?? 1)),
      facing: run.facing,
      weight: Math.min(arrived * arrived * (3 - 2 * arrived), frame.phase === 'out' ? frame.zoom : 1),
    };
    nameplate.show(frame.name, time - ENTRANCE.impact, reduceFlashing);
  }

  return {
    /** Before the devices are read. True while play halts. */
    hold(): boolean {
      if (!now) return false;
      input.pollGamepad();
      if (now.skippedAt === null && now.time >= ENTRANCE.skipFrom && wantsToSkip(input))
        now.skippedAt = now.time;
      return true;
    },
    /** First thing in every rendered frame, `dt` in seconds. */
    frame(hero: Point, dt: number): void {
      // A panel, a new level or the end of the run comes first.
      if (!deps.playing() || (now && now.level !== sim.level)) {
        // A dialogue that opens before anything was shown only delays the entrance.
        if (now && now.time < ENTRANCE.sound && now.skippedAt === null) rule.forget(now.entrance.sound);
        stop();
        if (deps.wanted && rehearsed !== sim.level) rehearse();
        return;
      }
      if (!now && deps.wanted && rehearsed !== sim.level) rehearse();
      if (now) now.time += dt;
      else start(hero);
      if (!now) return;
      if (now.time >= entranceEnd(now.skippedAt)) {
        stop();
        return;
      }
      if (!now.heard && now.time >= ENTRANCE.sound && now.skippedAt === null) {
        now.heard = true;
        audio?.entrance?.(now.entrance.sound);
      }
      draw(now);
    },
    /** Places on the way to the first boss of this level, for a drawing behind the loading screen. */
    closeUps(hero: Point): CloseView[] {
      if (!deps.wanted) return [];
      for (const row of observeWorld(sim).enemies) {
        const entrance =
          row.boss &&
          row.enemy.kind === 'understudy' &&
          entranceOf(row.live?.archetypeId, sim.level.tilesetId);
        if (!entrance) continue;
        const { close } = approach(row, entrance, hero);
        return PLACES.map((t) => mixView(rig.view, close, t));
      }
      return [];
    },
    get running() {
      return now !== null;
    },
    /** Camera for this frame, or null for the one of play. */
    get view() {
      return view;
    },
    get posing() {
      return posing;
    },
    /** Opacity of the interface. */
    get hud() {
      return hud;
    },
    /** Middle of the picture on the floor: from the hero to the boss. */
    focus(hero: Point): Point {
      if (!now) return hero;
      return {
        x: hero.x + (now.close.x - hero.x) * zoom,
        z: hero.z + (now.close.z - hero.z) * zoom,
      };
    },
    dispose(): void {
      now = null;
      nameplate.dispose();
    },
  };
}
