import type { FinaleCue } from '../../sim/systems/finale';

/**
 * The ink knot for each moment of the finale. Knots named `bark_` may play in every attempt, all others play
 * once per character. `address` is null: the director starts chapter 16 itself (`due`).
 */
export const FINALE_CUE_KNOTS: Readonly<Record<FinaleCue, string | null>> = {
  address: null,
  sovereign_rises: 'chapter_16_sovereign_rises',
  sovereign_after_death: 'bark_sovereign_after_death',
  sovereign_again: 'bark_sovereign_again',
  sovereign_floor_rings: 'sovereign_floor_rings',
  sovereign_folds_room: 'sovereign_folds_room',
  sovereign_player_hurt: 'bark_sovereign_player_hurt',
  sovereign_player_still: 'bark_sovereign_player_still',
  sovereign_core: 'sovereign_core',
  sovereign_down: 'chapter_16_sovereign_down',
  last_words: 'chapter_16_ensemble_silence',
  last_words_sovereign: 'chapter_16_sovereign_silence',
};
