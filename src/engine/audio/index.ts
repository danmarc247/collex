import type { AudioEngine } from './api';

export type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';

/**
 * Creates the one audio engine. Loads tone and zzfx with dynamic import (never in the boot chunk),
 * creates the shared AudioContext suspended, and is safe to call before any user gesture.
 * Call `unlock()` from the first click or key press.
 */
export async function createAudioEngine(): Promise<AudioEngine> {
  const { bootAudio } = await import('./boot');
  return bootAudio();
}
