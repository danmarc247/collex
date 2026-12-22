/** What the player calls the three currencies. Every panel, price tag, pickup line and text reads this. */

import type { Currencies } from './types';

export const CURRENCY_NAMES = {
  scrip: 'Scrip',
  tape: 'Alloy & Bolts',
  redactions: 'Cipher Keys',
} as const satisfies Record<keyof Currencies, string>;

/** Name of a single Cipher Key; the other two names do not change with the amount. */
export const ONE_CIPHER_KEY = 'Cipher Key';
