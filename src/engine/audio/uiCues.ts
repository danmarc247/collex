export const UI_SOUNDS = {
  typing: 'ui_typing',
  hover: 'ui_hover',
  click: 'ui_click',
  open: 'ui_open',
  close: 'ui_close',
  deny: 'ui_deny',
  equip: 'ui_equip',
  tab: 'ui_tab',
  lowHealth: 'ui_low_health',
} as const;

/** Menus can stay open on a single simulation tick. Use the audio clock for hover instead. */
export function createUiCues() {
  let lastTyping = -Infinity;
  let lastHover = -Infinity;
  return (name: keyof typeof UI_SOUNDS, now: number, counts: Map<string, number>) => {
    // A slow frame can reveal several characters. Never stack their transients.
    if (name === 'typing') {
      if (now - lastTyping < 0.01) return;
      lastTyping = now;
    }
    if (name === 'hover') {
      if (now - lastHover < 0.065) return;
      lastHover = now;
    }
    const sound = UI_SOUNDS[name];
    counts.delete(sound);
    return sound;
  };
}
