import { outpost } from './reviewsCombat';

const start = { ...outpost, issue: 'combo-counter-look', level: 12 } as const;

/** The kill counter on a dark and on a white floor. Part of `reviews`. */
export const streakReviews = [
  {
    ...start,
    id: 'streak-dark',
    look: 'corroded_noir',
    check:
      'Your chain starts at 8 kills and you cannot die. Sweep the crowd and watch the number on the left: at 10, 25 and 50 it gets larger and heavier. It tears only while it changes. Rows of light run out of it and slide back as your time runs out. Nothing may be cut off. Then turn on Reduce flashing: only the number changes.',
  },
  {
    ...start,
    id: 'streak-white',
    look: 'white_void',
    check:
      'Your chain starts at 92 kills on a white floor and you cannot die. Take it past 100, the last step. Judge whether number, words and time read at a glance without covering attack warnings.',
  },
] as const;
