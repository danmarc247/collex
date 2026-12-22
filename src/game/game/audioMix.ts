/** What the sound engine hears about the game: volumes from the settings, events, and the mix for the place of the hero. */
import type { AudioEngine, AudioMix, ListenerState } from '../../engine/audio/api';
import type { MusicLoopDriver } from '../../engine/audio/musicHook';
import type { SimInternal } from '../../sim/create';
import type { SimEvent } from '../../sim/events';
import { worldToHex } from '../../sim/hex';
import type { Zone } from '../../sim/level';
import type { Sim } from '../../sim/sim';
import { Enemy, Health, Position, Run } from '../../sim/traits';
import type { CameraRig } from '../camera';
import type { Settings } from '../hud/state';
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

/** Returns the same object every frame, filled anew. */
export function createAudioMix(deps: {
  sim: Sim;
  /** Strength of the low rumble that the tension of the Zone asks for. */
  rumble(): number;
  /** A menu is open or the game does not run. */
  inMenu(): boolean;
}): (hero: Point) => AudioMix {
  const { sim } = deps;
  const zones: Partial<Record<Zone, number>> = {};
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
    sim.world.query(Enemy, Position).forEach((e) => {
      const E = e.get(Enemy);
      const q = e.get(Position);
      if (!E?.awake || !q) return;
      const distance2 = (q.x - hero.x) ** 2 + (q.z - hero.z) ** 2;
      if (distance2 < range2) awake++;
      const meta = (sim as SimInternal).sector2EntityMeta?.[Number(e)];
      if (
        (meta?.isBoss || E.kind === 'understudy' || E.pack === 9999 || (E as { boss?: boolean }).boss) &&
        (e.get(Health)?.hp ?? 0) > 0 &&
        distance2 < (mix.bossDistance ?? Infinity) ** 2
      ) {
        mix.bossDistance = Math.sqrt(distance2);
        mix.capstoneBoss = meta?.isCapstone ?? false;
      }
    });
    return awake;
  };

  return (hero) => {
    const r = sim.world.get(Run);
    markRoom(hero);
    const baseCombat = Math.min(1, awakeNear(hero) / 8);
    const rumbleCombat = Math.min(0.65, deps.rumble() * 0.5);
    mix.combat = Math.max(baseCombat, rumbleCombat);
    mix.compliance = (r?.compliance ?? 0) / 100;
    mix.friction = (r?.friction ?? 0) / 100;
    mix.menu = deps.inMenu();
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
