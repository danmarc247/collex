import type { AudioEngine } from './api';
import { prepareAudioGraphsForContext } from './audioGraph';
import type { HubFlickerLight, HubSoundscapeController, HubSoundscapeOptions } from './hubSoundscape';
import { HUB_REFERENCE_VOLUMES } from './hubSoundscape/loudness.data';

/** 20 Hz spatial hub soundscape update cadence (matches `AudioEngineCore.stepAmbience()`). */
const HUB_UPDATE_INTERVAL_MS = 50;

export type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';
export type {
  HubFlickerLight,
  HubListenerPose,
  HubSoundscapeOptions,
  HubSoundscapeSnapshot,
  HubZoneId,
  HubZoneWeights,
} from './hubSoundscape';

type HubControllerFactory = (options?: HubSoundscapeOptions) => HubSoundscapeController;

/**
 * Attaches the Outpost-04 spatial hub soundscape lifecycle onto an `AudioEngine` instance
 * while preserving 100% of the underlying engine API.
 */
export function attachHubSoundscape<T extends AudioEngine & { context?: BaseAudioContext }>(
  core: T,
  createController: HubControllerFactory,
): T {
  const baseUnlock = core.unlock.bind(core);
  const baseSetScene = core.setScene.bind(core);
  const baseSetVolumes = core.setVolumes.bind(core);
  const baseUpdate = core.update.bind(core);
  const baseSetPaused = core.setPaused.bind(core);
  const baseDispose = core.dispose.bind(core);

  let hubSoundscape: HubSoundscapeController | null = null;
  let inHub = false;
  let paused = false;
  /** Its output bypasses the engine's volume buses, so it is gone while those are off (and scaled by `level`). */
  let muted = false;
  /** Master and Ambience against their defaults, applied to its own output. */
  let level = 1;
  let disposed = false;
  let ducked = false;
  let hubAccumMs = 0;
  let hubPrimed = false;
  const hubPose = { x: 23.5, z: 17.5, azimuth: 0, tick: 0 };
  const hubLights: HubFlickerLight[] = [];
  /** With *Reduce flashing* no tube strikes, so none clicks. */
  const NO_LIGHTS: readonly HubFlickerLight[] = [];

  /** Resumes the context it shares with the engine, so never before the first gesture or during a pause. */
  const wakeHubSoundscape = async (): Promise<void> => {
    if (disposed || paused || !core.unlocked) return;
    if (hubSoundscape && !hubSoundscape.unlocked) await hubSoundscape.unlock();
  };

  const ensureHubSoundscape = (): HubSoundscapeController | null => {
    if (disposed || muted) return null;
    if (!hubSoundscape) {
      hubSoundscape = createController({ context: core.context ?? null });
      hubSoundscape.setLevel(level);
      void wakeHubSoundscape();
      if (ducked) {
        hubSoundscape.setOverlayOpen(true);
      }
    }
    return hubSoundscape;
  };

  const disposeHubSoundscape = (): void => {
    hubAccumMs = 0;
    hubPrimed = false;
    if (!hubSoundscape) return;
    hubSoundscape.dispose();
    hubSoundscape = null;
  };

  core.unlock = async () => {
    await baseUnlock();
    if (core.unlocked) prepareAudioGraphsForContext(core.context);
    await wakeHubSoundscape();
  };

  core.setVolumes = (volumes) => {
    baseSetVolumes(volumes);
    muted = !(volumes.master > 0 && (volumes.effects > 0 || volumes.ambience > 0));
    const { master, ambience } = HUB_REFERENCE_VOLUMES;
    level = (volumes.master / master) * (volumes.ambience / ambience);
    if (muted) disposeHubSoundscape();
    else hubSoundscape?.setLevel(level);
  };

  core.setScene = (theme, depth, lights, place) => {
    baseSetScene(theme, depth, lights, place);
    // The spatial soundscape is laid out on the floor plan of Outpost-04 only.
    inHub = theme === 'hub' && depth <= 0;
    hubLights.length = 0;
    if (inHub) {
      for (let i = 0; i < lights.length; i++) {
        const light = lights[i];
        if (light && light.flicker !== 'steady') {
          hubLights.push({ id: i, flicker: light.flicker, x: light.x, z: light.z });
        }
      }
      ensureHubSoundscape();
    } else {
      disposeHubSoundscape();
    }
  };

  core.update = (listener, mix, dt) => {
    baseUpdate(listener, mix, dt);
    if (disposed || paused || !core.unlocked) return;
    const isHub = mix.hub ?? inHub;
    if (!isHub) {
      disposeHubSoundscape();
      return;
    }
    const ctrl = ensureHubSoundscape();
    if (!ctrl) return;
    const dtMs = Math.min(Math.max(dt, 0), 0.25) * 1000;
    const overlayChanged = ducked !== mix.menu;
    if (overlayChanged) {
      ducked = mix.menu;
      ctrl.setOverlayOpen(ducked);
    }
    hubAccumMs += dtMs;
    if (hubPrimed && !overlayChanged && hubAccumMs < HUB_UPDATE_INTERVAL_MS) return;
    const stepMs = hubAccumMs;
    hubAccumMs = 0;
    hubPrimed = true;
    hubPose.x = listener.x;
    hubPose.z = listener.z;
    hubPose.azimuth = listener.azimuth;
    hubPose.tick = listener.tick;
    ctrl.tick(hubPose, stepMs, listener.reduceFlashing ? NO_LIGHTS : hubLights);
  };

  core.updateHubSoundscape = (listenerX, listenerZ, nextDucked) => {
    if (disposed || paused) return;
    const ctrl = ensureHubSoundscape();
    if (!ctrl) return;
    if (ducked !== nextDucked) {
      ducked = nextDucked;
      ctrl.setOverlayOpen(ducked);
    }
    hubAccumMs = 0;
    hubPrimed = true;
    hubPose.x = listenerX;
    hubPose.z = listenerZ;
    ctrl.tick(hubPose, 1000 / 60, hubLights);
  };

  core.setPaused = (nextPaused) => {
    paused = nextPaused;
    baseSetPaused(nextPaused);
    void wakeHubSoundscape();
  };

  core.dispose = () => {
    if (disposed) return;
    disposed = true;
    inHub = false;
    hubLights.length = 0;
    disposeHubSoundscape();
    baseDispose();
  };

  return core;
}

/**
 * Creates the one audio engine. Loads tone and zzfx with dynamic import (never in the boot chunk),
 * creates the shared AudioContext suspended, and is safe to call before any user gesture.
 * Call `unlock()` from the first click or key press.
 */
export async function createAudioEngine(): Promise<AudioEngine> {
  const [{ bootAudio }, { createHubSoundscape }] = await Promise.all([
    import('./boot'),
    import('./hubSoundscape'),
  ]);
  const core = await bootAudio();
  return attachHubSoundscape(core, createHubSoundscape);
}
