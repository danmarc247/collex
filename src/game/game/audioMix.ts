/** What the sound engine hears about the game: volumes from the settings, events, and the mix for the place of the hero. */
import type { AudioEngine, AudioMix, ListenerState, StoryMood } from '../../engine/audio/api';
import type { MusicLoopDriver } from '../../engine/audio/musicHook';
import { worldToHex } from '../../sim/core';
import type { Zone } from '../../sim/level';
import { observeWorld } from '../../sim/observations';
import { finaleSilence } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import { lineOfSight } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { CollapseOptions } from '../collapse';
import type { Settings } from '../contracts/hudState';
import type { AirSound } from '../view/level/weather/airSound';
import type { ViewContext } from '../view/types';
import { drawnSteps } from './drawnSteps';
import type { Point } from './targets';
import { GAME } from './tuning.data';

type Volumes = Pick<Settings, 'master' | 'effects' | 'ambience' | 'music' | 'muted'>;

export function applyVolumes(
  audio: AudioEngine | null,
  music: () => MusicLoopDriver | undefined,
  settings: Volumes,
): void {
  const gainScale = settings.muted ? 0 : 1;
  audio?.setVolumes({
    master: settings.master * gainScale,
    effects: settings.effects,
    ambience: settings.ambience,
  });
  const driver = music() as { setVolume?: (v: number) => void } | undefined;
  driver?.setVolume?.(settings.muted ? 0 : settings.master * settings.music);
}

/** The menu flag of the mix: the HUD has the input, or the game is not being played. */
export const menuOpen = (hudCapturesInput: boolean, flow: string): boolean =>
  hudCapturesInput || flow !== 'playing';

export interface StoryMoodController {
  setConversation(mood: StoryMood | null): void;
  setBark(mood: StoryMood): void;
  current(): StoryMood | null;
}

const BARK_MOOD_TTL_MS = 6000;

/** Tracks active `#mood:` ducking: conversation mood takes priority; non-conversation barks expire after 6 s. */
export function createStoryMood(now: () => number = () => performance.now()): StoryMoodController {
  let conv: StoryMood | null = null;
  let bark: StoryMood | null = null;
  let barkUntil = 0;
  return {
    setConversation(mood) {
      conv = mood;
      if (mood !== null) bark = null;
    },
    setBark(mood) {
      bark = mood;
      barkUntil = now() + BARK_MOOD_TTL_MS;
    },
    current() {
      if (conv !== null) return conv;
      if (bark !== null && now() < barkUntil) return bark;
      bark = null;
      return null;
    },
  };
}

const EMPTY_ZONES: Partial<Record<Zone, number>> = Object.freeze({});
const SINGLE_ZONES = new Map<Zone, Partial<Record<Zone, number>>>();
function singleZone(zone: Zone): Partial<Record<Zone, number>> {
  let entry = SINGLE_ZONES.get(zone);
  if (!entry) {
    entry = Object.freeze({ [zone]: 1 });
    SINGLE_ZONES.set(zone, entry);
  }
  return entry;
}

/** Cells across, of a room that sounds like a passage and of one that sounds like a hall. */
const PASSAGE = 4;
const HALL = 16;

/** 0 in a passage or between rooms, 1 in a large hall. */
export function openness(room: { w: number; h: number } | null): number {
  if (!room) return 0;
  const across = Math.sqrt(room.w * room.h);
  return Math.min(1, Math.max(0, (across - PASSAGE) / (HALL - PASSAGE)));
}

/** Metres around the hero within which no wall is looked for: a corner beside them hides nothing. */
const BESIDE = 2.5;

/** Asks whether a wall stands between the hero and a sound. */
export const wallBetween =
  (sim: Sim, hero: Point) =>
  (x: number, z: number): boolean =>
    Math.hypot(x - hero.x, z - hero.z) > BESIDE && !lineOfSight(sim.nav, sim.level, hero.x, hero.z, x, z);

/** Returns the same object every frame, filled anew. */
export function createAudioMix(deps: {
  sim: Sim;
  /** Strength of the low rumble that the tension of the Zone asks for. */
  rumble(): number;
  /** A menu is open or the game does not run. */
  inMenu(): boolean;
  /** Active story `#mood:` ducking, if any. */
  storyMood?(): StoryMood | null;
  /** A boss makes its entrance: everything but its own sound steps back. */
  entrance?(): boolean;
}): (hero: Point) => AudioMix {
  const { sim } = deps;
  const silence = { emitterOn: false, emitterOff: false, waterStill: false };
  const hexScratch = { col: 0, row: 0 };
  const mix: AudioMix = {
    zones: EMPTY_ZONES,
    combat: 0,
    compliance: 0,
    friction: 0,
    menu: false,
    bossDistance: Infinity,
    capstoneBoss: false,
    finaleSilence: undefined,
    storyMood: undefined,
  };
  let lastLevelRooms: unknown = null;
  let lastRoom: (typeof sim.level.rooms)[number] | null = null;

  const markRoom = (hero: Point): void => {
    const rooms = sim.level.rooms;
    if (rooms !== lastLevelRooms) {
      lastLevelRooms = rooms;
      lastRoom = null;
    }
    worldToHex(hero.x, hero.z, hexScratch);
    const cx = hexScratch.col;
    const cz = hexScratch.row;
    if (
      lastRoom &&
      cx >= lastRoom.x &&
      cx < lastRoom.x + lastRoom.w &&
      cz >= lastRoom.y &&
      cz < lastRoom.y + lastRoom.h
    ) {
      mix.zones = singleZone(lastRoom.zone);
      return;
    }
    lastRoom = null;
    for (let i = 0; i < rooms.length; i++) {
      const m = rooms[i];
      if (m && cx >= m.x && cx < m.x + m.w && cz >= m.y && cz < m.y + m.h) {
        lastRoom = m;
        mix.zones = singleZone(m.zone);
        return;
      }
    }
    mix.zones = EMPTY_ZONES;
  };

  const awakeNear = (hero: Point): number => {
    let awake = 0;
    let bestBossDist2 = Infinity;
    let bestCapstone = false;
    const range2 = GAME.combatRange ** 2;
    const enemies = observeWorld(sim).enemies;
    for (let i = 0; i < enemies.length; i++) {
      const row = enemies[i];
      if (!row) continue;
      const E = row.enemy;
      const q = row.position;
      if (!E?.awake || !q) continue;
      const dx = q.x - hero.x;
      const dz = q.z - hero.z;
      const distance2 = dx * dx + dz * dz;
      if (distance2 < range2) awake++;
      if (row.boss && (row.health?.hp ?? 0) > 0 && distance2 < bestBossDist2) {
        bestBossDist2 = distance2;
        bestCapstone = row.capstone;
      }
    }
    mix.bossDistance = bestBossDist2 < Infinity ? Math.sqrt(bestBossDist2) : Infinity;
    mix.capstoneBoss = bestCapstone;
    return awake;
  };

  return (hero) => {
    const r = observeWorld(sim).run;
    markRoom(hero);
    const baseCombat = Math.min(1, awakeNear(hero) / 8);
    const rumbleCombat = Math.min(0.65, deps.rumble() * 0.5);
    const fs = finaleSilence(sim);
    if (fs) {
      silence.emitterOn = fs.emitterOn;
      silence.emitterOff = fs.emitterOff;
      silence.waterStill = fs.waterStill;
      mix.finaleSilence = silence;
    } else {
      mix.finaleSilence = undefined;
    }
    mix.combat = fs?.active ? 0 : Math.max(baseCombat, rumbleCombat);
    mix.compliance = (r?.compliance ?? 0) / 100;
    mix.friction = (r?.friction ?? 0) / 100;
    mix.menu = deps.inMenu();
    const health = observeWorld(sim).players[0]?.health;
    mix.health = health && health.max > 0 ? health.hp / health.max : 1;
    mix.openness = openness(lastRoom);
    mix.entrance = Boolean(deps.entrance?.());
    const mood = deps.storyMood?.() ?? null;
    mix.storyMood = mood !== null ? mood : undefined;
    return mix;
  };
}

/** Hands events and mix to the sound engine, once per rendered frame. */
export function createSoundFrame(deps: {
  audio: AudioEngine | null;
  rig: Pick<CameraRig, 'azimuth'>;
  settings(): Pick<Settings, 'reduceFlashing' | 'reducedMotion'>;
  /** For walls between the hero and a sound. */
  sim?: Sim;
  /** The view tells what starts in this picture of steam, sparks and short circuits. */
  view?: Pick<ViewContext, 'airSounds' | 'footfalls'>;
  mixFor(hero: Point): AudioMix;
  score?(mix: AudioMix, dt: number): void;
  /** The title and the prompt after the Collapse: music, but no sounds of the place. */
  musicOnly?(): boolean;
}): (events: readonly SimEvent[], hero: Point, tick: number, dt: number) => void {
  const { audio, rig } = deps;
  const listener: ListenerState = { x: 0, z: 0, azimuth: 0, tick: 0, reduceFlashing: false };
  if (deps.sim) listener.blocked = wallBetween(deps.sim, listener);
  const air: AirSound[] = [];
  if (audio && deps.view) deps.view.airSounds = air;
  const heard = audio && deps.sim && deps.view ? drawnSteps(deps.sim, deps.view) : null;
  return (events, hero, tick, dt) => {
    if (!audio) return;
    listener.x = hero.x;
    listener.z = hero.z;
    listener.azimuth = rig.azimuth;
    listener.tick = tick;
    const { reduceFlashing, reducedMotion } = deps.settings();
    listener.reduceFlashing = reduceFlashing;
    listener.reducedMotion = reducedMotion;
    const mix = deps.mixFor(hero);
    if (!deps.musicOnly?.()) {
      audio.handle(heard?.(events) ?? events, listener);
      for (const s of air) audio.spot?.(s.name, s.x, s.z, listener);
      audio.update(listener, mix, dt);
    }
    air.length = 0;
    if (deps.view?.footfalls) deps.view.footfalls.length = 0;
    deps.score?.(mix, dt);
  };
}

/** What the Collapse takes from the game: its sound, asleep until the prompt, and the live settings. */
export function collapseSound(audio: AudioEngine | null, settings: () => Settings): CollapseOptions {
  return {
    calm: () => settings().reduceFlashing,
    still: () => settings().reducedMotion,
    volume: () => (settings().muted ? 0 : settings().master * settings().effects),
    onEnter: () => audio?.setPaused(true),
    // The place is gone: only the owner's `refused` loop is heard on the black screen.
    onPrompt: () => {
      applyVolumes(audio, () => undefined, { ...settings(), effects: 0, ambience: 0 });
      audio?.setPaused(document.visibilityState === 'hidden');
    },
  };
}

/** A pointer or key can unlock the UI before the simulation starts. */
export function bindUiAudio(audio: AudioEngine | null, testMode: boolean) {
  const listeners = new AbortController();
  if (audio && !testMode) {
    const unlock = () => {
      if (audio.unlocked) {
        listeners.abort();
        return;
      }
      void audio
        .unlock()
        .then(() => {
          if (audio.unlocked) listeners.abort();
        })
        .catch(() => {});
    };
    for (const event of ['pointerdown', 'keydown', 'touchend'])
      window.addEventListener(event, unlock, { capture: true, signal: listeners.signal });
    if (audio.context?.state === 'running') unlock();
  }
  return () => listeners.abort();
}
