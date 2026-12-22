import type { AudioEngine } from '../../engine/audio/api';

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
