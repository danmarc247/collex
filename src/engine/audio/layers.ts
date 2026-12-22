/**
 * Ambience layer table: pure data and pure functions, importable in Node tests (no tone, no DOM).
 * Every layer is a small synthesis recipe the engine builds from noise, oscillators and filters.
 * Nothing here is music: no notes in sequence, no chords, no transport, no beat.
 *
 * The parts are in `layers/`; this file keeps the import path and the exports.
 */

export { blendCharacter, chooseRunning, layerGains, zoneWeights } from './layers/mix';
export { LAYERS } from './layers/table';
export { AUDIO_TUNING } from './layers/tuning.data';
export { THEME_ZONE, ZONE_CHARACTER, type ZoneCharacter } from './layers/zoneCharacter.data';
export type * from './layerTypes';
