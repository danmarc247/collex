import { UI_SOUNDS } from './sounds';

/** Menus can stay open on a single simulation tick. Use the audio clock for hover instead. */
export function createUiCues() {
  let lastHover = -Infinity;
  return (name: keyof typeof UI_SOUNDS, now: number, counts: Map<string, number>) => {
    if (name === 'hover') {
      if (now - lastHover < 0.065) return;
      lastHover = now;
    }
    const sound = UI_SOUNDS[name];
    counts.delete(sound);
    return sound;
  };
}
