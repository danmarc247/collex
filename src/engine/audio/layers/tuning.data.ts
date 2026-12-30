/** Engine tuning: every mixing number in one place. */
export const AUDIO_TUNING = {
  /** Most ambience layers running at once (CPU). */
  maxLayers: 18,
  /** Seconds: time constant of layer gain smoothing. */
  layerTau: 1.6,
  /** Seconds: time constant of zone reverb character changes. */
  zoneTau: 2.5,
  /** Below this smoothed gain a layer counts as silent and may be stopped. */
  silent: 0.0015,
  /** Above this smoothed gain a layer counts as audible for debug(). */
  audible: 0.01,
  /** Ambience bus level before the ambience volume: sits clearly below effects. */
  ambienceLevel: 0.22,
  /** Effects bus level before the effects volume. */
  effectsLevel: 0.55,
  /** Ambience gain while a menu is open. */
  menuDuck: 0.6,
  /** What is left of the ambience and of the sounds of the fight while a boss makes its entrance. */
  entrance: {
    ambience: 0.3,
    voices: 0.25,
    /** Its own sound, over the usual cap of one voice: louder than a blow in the fight. */
    level: 1.8,
  },
  /** Master limiter threshold, dB. */
  limiterDb: -3,
  /** Delay line times (s) left and right, feedback, loop low-pass (Hz), wobble (s, Hz). */
  delay: { left: 0.43, right: 0.51, feedback: 0.38, lowpass: 2300, wobble: 0.004, wobbleRate: 0.13 },
  /** Hall and room impulse responses: seconds, high-frequency damping. */
  hall: { seconds: 4.2, damping: 0.9 },
  room: { seconds: 0.55, damping: 0.5 },
  /** Positional light voices. */
  lightVoices: 6,
  lightRadius: 16,
  /** Seconds between re-assignments of light voices to the nearest lights. */
  lightReassign: 0.25,
  /** One-shot voice pool and per-call caps. */
  oneShotVoices: 28,
  maxPlaysPerHandle: 16,
  maxDistance: 30,
  /** Depth (floors) at which depth-reactive layers reach full level. */
  fullDepth: 12,
} as const;
