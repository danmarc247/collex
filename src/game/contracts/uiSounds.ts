/** Sounds the interface may ask for; the audio engine has one for each. */
export const HUD_UI_SOUNDS = [
  'typing',
  'word',
  'hover',
  'click',
  'open',
  'close',
  'deny',
  'equip',
  'tab',
  'lowHealth',
] as const;
export type HudUiSoundName = (typeof HUD_UI_SOUNDS)[number];
