import { linear, rounded } from '../core';
import { STIM_PRICE_BASE, STIM_PRICE_GROWTH } from './tuning';

export function stimPrice(level: number): number {
  return rounded(STIM_PRICE_BASE * linear(1, STIM_PRICE_GROWTH, Math.max(1, level) - 1));
}
