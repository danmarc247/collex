/** Loudness ceiling, ducking and buzz levels. */

/** Target loudness headroom from GAME.md: -18 LUFS integrated, true peak <= -1.5 dB. */
export const HUB_TARGET_LUFS = -18;
export const HUB_TRUE_PEAK_DB = -1.5;
export const HUB_GAIN_CEILING_LINEAR = 10 ** (HUB_TARGET_LUFS / 20);

/** Slider positions at which the hub plays at `HUB_GAIN_CEILING_LINEAR`: the game's defaults. */
export const HUB_REFERENCE_VOLUMES = { master: 0.8, ambience: 0.8 } as const;

/** Ducking constants: -6 dB over 200 ms. */
export const HUB_DUCK_DB = -6;
export const HUB_DUCK_GAIN = 10 ** (HUB_DUCK_DB / 20);
export const HUB_DUCK_RAMP_MS = 200;

/** Maximum continuous ballast buzz linear weight relative to flicker intensity. */
export const HUB_BALLAST_BUZZ_SCALE = 0.35;
