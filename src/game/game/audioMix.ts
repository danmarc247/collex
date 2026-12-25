/** What the sound engine hears about the game: volumes from the settings, events, and the mix for the place of the hero. */
import type { AudioEngine, AudioMix, ListenerState, StoryMood } from '../../engine/audio/api';
import type { MusicLoopDriver } from '../../engine/audio/musicHook';
import { worldToHex } from '../../sim/core';
import type { Zone } from '../../sim/level';
import { observeWorld } from '../../sim/observations';
import { finaleSilence } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { CollapseOptions } from '../collapse';
import type { Settings } from '../contracts/hudState';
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

/** Returns the same object every frame, filled anew. */
export function createAudioMix(deps: {
  sim: Sim;
  /** Strength of the low rumble that the tension of the Zone asks for. */
  rumble(): number;
  /** A menu is open or the game does not run. */
  inMenu(): boolean;
  /** Active story `#mood:` ducking, if any. */
  storyMood?(): StoryMood | null;
}): (hero: Point) => AudioMix {
  const { sim } = deps;
  const zones: Partial<Record<Zone, number>> = {};
  const silence = { emitterOn: false, emitterOff: false, waterStill: false };
  const mix: AudioMix = { zones, combat: 0, compliance: 0, friction: 0, menu: false };

  const markRoom = (hero: Point): void => {
    for (const k in zones) delete zones[k as Zone];
    const { col: cx, row: cz } = worldToHex(hero.x, hero.z);
    const rooms = sim.level.rooms;
    for (let i = 0; i < rooms.length; i++) {
      const m = rooms[i];
      if (m && cx >= m.x && cx < m.x + m.w && cz >= m.y && cz < m.y + m.h) {
        zones[m.zone] = 1;
        break;
      }
    }
  };

  const awakeNear = (hero: Point): number => {
    let awake = 0;
    mix.bossDistance = Infinity;
    mix.capstoneBoss = false;
    const range2 = GAME.combatRange ** 2;
    observeWorld(sim).enemies.forEach(({ enemy: E, position: q, health, boss, capstone }) => {
      if (!E?.awake || !q) return;
      const distance2 = (q.x - hero.x) ** 2 + (q.z - hero.z) ** 2;
      if (distance2 < range2) awake++;

      if (boss && (health?.hp ?? 0) > 0 && distance2 < (mix.bossDistance ?? Infinity) ** 2) {
        mix.bossDistance = Math.sqrt(distance2);
        mix.capstoneBoss = capstone;
      }
    });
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
      delete mix.finaleSilence;
    }
    mix.combat = fs?.active ? 0 : Math.max(baseCombat, rumbleCombat);
    mix.compliance = (r?.compliance ?? 0) / 100;
    mix.friction = (r?.friction ?? 0) / 100;
    mix.menu = deps.inMenu();
    const mood = deps.storyMood?.() ?? null;
    if (mood !== null) mix.storyMood = mood;
    else delete mix.storyMood;
    return mix;
  };
}

/** Hands events and mix to the sound engine, once per rendered frame. */
export function createSoundFrame(deps: {
  audio: AudioEngine | null;
  rig: Pick<CameraRig, 'azimuth'>;
  reduceFlashing(): boolean;
  mixFor(hero: Point): AudioMix;
  score?(mix: AudioMix, dt: number): void;
  /** The title and the prompt after the Collapse: music, but no sounds of the place. */
  musicOnly?(): boolean;
}): (events: readonly SimEvent[], hero: Point, tick: number, dt: number) => void {
  const { audio, rig } = deps;
  const listener: ListenerState = { x: 0, z: 0, azimuth: 0, tick: 0, reduceFlashing: false };
  return (events, hero, tick, dt) => {
    if (!audio) return;
    listener.x = hero.x;
    listener.z = hero.z;
    listener.azimuth = rig.azimuth;
    listener.tick = tick;
    listener.reduceFlashing = deps.reduceFlashing();
    const mix = deps.mixFor(hero);
    if (!deps.musicOnly?.()) {
      audio.handle(events, listener);
      audio.update(listener, mix, dt);
    }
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
      if (!audio.unlocked)
        void audio
          .unlock()
          .then(() => listeners.abort())
          .catch(() => {});
    };
    for (const event of ['pointerdown', 'keydown', 'touchend'])
      window.addEventListener(event, unlock, { capture: true, signal: listeners.signal });
    if (audio.context?.state === 'running') unlock();
  }
  return () => listeners.abort();
}
