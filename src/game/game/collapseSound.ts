/** What the Collapse takes from the game: its sound, asleep until the prompt, and the live settings. */
import type { AudioEngine } from '../../engine/audio/api';
import type { CollapseOptions } from '../collapse';
import type { Settings } from '../hud/state';
import { applyVolumes } from './audioMix';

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
