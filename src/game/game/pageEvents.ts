/** What happens when the player switches tabs or leaves the page: save, pause, silence. */
import type { AudioEngine } from '../../engine/audio/api';
import { type CollapseController, shouldPauseGameAudio } from '../collapse';
import type { Flow } from '../flow';
import { saveOnLeave } from '../storage/leaveSave';

/** Returns the function that stops listening. */
export function watchPage(deps: {
  flow: Flow;
  audio: AudioEngine | null;
  collapse: Pick<CollapseController, 'phase'>;
  testMode: boolean;
  persist(): unknown;
}): () => void {
  const { flow, audio, collapse, persist } = deps;
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      persist();
      if (flow.state === 'playing' && !deps.testMode) flow.send({ type: 'PAUSE' });
    }
    // The context sleeps while the tab is hidden or during the Collapse, until its prompt.
    if (collapse.phase === 'idle' || collapse.phase === 'prompt') {
      audio?.setPaused(shouldPauseGameAudio(document.visibilityState, collapse.phase));
    }
  };
  // Another window has the keyboard now, so nobody steers the hero.
  const onBlur = () => {
    if (flow.state === 'playing' && !deps.testMode) flow.send({ type: 'PAUSE' });
  };
  const listeners = new AbortController();
  document.addEventListener('visibilitychange', onVisibility, { signal: listeners.signal });
  window.addEventListener('blur', onBlur, { signal: listeners.signal });
  const offLeave = saveOnLeave(persist);
  return () => {
    listeners.abort();
    offLeave();
  };
}
